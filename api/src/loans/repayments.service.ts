import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ActorType, InstallmentStatus, LoanStatus, NotificationType, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/index.js';
import { writeAudit } from '../common/audit.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RecordPaymentDto } from './dto/record-payment.dto.js';
import { d, lockLoan, money, notifyBorrower, todayUtc, transitionLoan, UNPAID_INSTALLMENT } from './loan-helpers.js';
import { isPastDue } from './overdue-rules.js';
import { allocatePayment } from './payment-allocator.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

const LIVE: LoanStatus[] = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];

export const newReference = () => `TXN-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
export const asObject = (v: Prisma.JsonValue | null | undefined): Record<string, Prisma.JsonValue> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Prisma.JsonValue>) : {};

/** `id` is the staff id for STAFF, the borrower id for BORROWER. */
export interface PaymentActor { type: ActorType; id?: string; ip?: string }
export type PaymentTxn =
  | { existingId: string } // a PENDING transaction that is now confirmed
  | { create: { idempotencyKey: string; providerRef?: string; method: string } };

interface Staff { id: string; ip?: string }

@Injectable()
export class RepaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A staff member records money they received (cash, a transfer...). Booked immediately. */
  async record(loanId: string, dto: RecordPaymentDto, staff: Staff) {
    // A repeated idempotency key returns the original payment instead of charging twice.
    const replay = await this.findReplay(loanId, dto.idempotencyKey);
    if (replay) return replay;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const r = await this.apply(tx, {
          loanId, amount: d(dto.amount), strict: true,
          actor: { type: ActorType.STAFF, id: staff.id, ip: staff.ip },
          txn: { create: { idempotencyKey: dto.idempotencyKey, providerRef: dto.providerRef, method: dto.method } },
        });
        return { replayed: false, ...r };
      });
    } catch (error) {
      // Two requests with the same key raced: the loser lands here, so return the winner's payment.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const again = await this.findReplay(loanId, dto.idempotencyKey);
        if (again) return again;
      }
      throw error;
    }
  }

  /**
   * Books `amount` against the loan's schedule. The caller owns the database transaction.
   *  - strict (staff): paying more than is owed is an error.
   *  - not strict (a payment the provider already collected): allocate what fits and record the
   *    leftover as `excess` for a refund. The money is real, so it is never silently dropped.
   */
  async apply(
    tx: Prisma.TransactionClient,
    a: { loanId: string; amount: Decimal; strict: boolean; actor: PaymentActor; txn: PaymentTxn },
  ) {
    // Serialize payments (and the overdue sweep) on the same loan.
    await lockLoan(tx, a.loanId);

    const loan = await tx.loan.findFirst({
      where: { id: a.loanId, deletedAt: null },
      select: { id: true, status: true, loanNumber: true, borrowerId: true, currency: true },
    });
    if (!loan) throw new NotFoundException('Loan not found');
    const live = LIVE.includes(loan.status);
    if (a.strict && !live) throw new ConflictException('Payments can only be recorded on a disbursed loan');

    let pending: { id: string; metadata: Prisma.JsonValue } | null = null;
    if ('existingId' in a.txn) {
      const t = await tx.transaction.findUnique({ where: { id: a.txn.existingId }, select: { id: true, loanId: true, status: true, metadata: true } });
      if (!t || t.loanId !== a.loanId) throw new NotFoundException('Payment not found');
      if (t.status !== TransactionStatus.PENDING) throw new ConflictException('This payment was already settled');
      pending = t;
    }

    const rows = live
      ? await tx.repaymentSchedule.findMany({ where: { loanId: a.loanId, status: { in: [...UNPAID_INSTALLMENT] } }, orderBy: { installmentNumber: 'asc' } })
      : [];
    const owed = rows.map((r) => ({
      id: r.id, installmentNumber: r.installmentNumber,
      penalty: d(r.penaltyAmount).minus(d(r.penaltyPaid)), fee: d(r.feeAmount).minus(d(r.feePaid)),
      interest: d(r.interestAmount).minus(d(r.interestPaid)), principal: d(r.principalAmount).minus(d(r.principalPaid)),
    }));
    const outstanding = owed.reduce((s, o) => s.plus(o.penalty).plus(o.fee).plus(o.interest).plus(o.principal), new Decimal(0));

    if (a.strict && a.amount.gt(outstanding)) {
      throw new BadRequestException(`Payment of ${money(a.amount)} is more than the outstanding balance of ${money(outstanding)} ${loan.currency}`);
    }
    const applied = Decimal.min(a.amount, outstanding);
    const excess = a.amount.minus(applied);

    const { allocations } = allocatePayment(applied, owed);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const now = new Date();
    const today = todayUtc();

    for (const al of allocations) {
      const row = byId.get(al.id)!;
      const amountPaid = d(row.amountPaid).plus(al.total);
      const left = Decimal.max(d(row.amountDue).minus(amountPaid), 0);
      const paid = left.isZero();
      await tx.repaymentSchedule.update({
        where: { id: al.id },
        data: {
          penaltyPaid: money(d(row.penaltyPaid).plus(al.penalty)), feePaid: money(d(row.feePaid).plus(al.fee)),
          interestPaid: money(d(row.interestPaid).plus(al.interest)), principalPaid: money(d(row.principalPaid).plus(al.principal)),
          amountPaid: money(amountPaid), remainingBalance: money(left),
          // A part-paid installment that is already late stays OVERDUE, so it is not hidden from arrears tracking.
          status: paid ? InstallmentStatus.PAID : isPastDue(row.dueDate, today) ? InstallmentStatus.OVERDUE : InstallmentStatus.PARTIALLY_PAID,
          paidAt: paid ? now : undefined,
        },
      });
    }

    const sum = (f: (x: (typeof allocations)[number]) => Decimal) => allocations.reduce((t, x) => t.plus(f(x)), new Decimal(0));
    const breakdown = {
      principalAmount: money(sum((x) => x.principal)), interestAmount: money(sum((x) => x.interest)),
      feeAmount: money(sum((x) => x.fee)), penaltyAmount: money(sum((x) => x.penalty)),
    };
    const excessMeta = excess.gt(0) ? { excess: money(excess), excessNote: 'More was collected than was owed. Refund the difference.' } : {};
    const select = { id: true, reference: true, amount: true, status: true, createdAt: true } as const;

    const payment = pending
      ? await tx.transaction.update({
          where: { id: pending.id },
          data: { status: TransactionStatus.SUCCESS, processedAt: now, ...breakdown, metadata: { ...asObject(pending.metadata), ...excessMeta } as Prisma.InputJsonObject },
          select,
        })
      : await tx.transaction.create({
          data: {
            loanId: a.loanId, type: TransactionType.REPAYMENT, status: TransactionStatus.SUCCESS, amount: money(a.amount),
            reference: newReference(), providerRef: 'create' in a.txn ? a.txn.create.providerRef : undefined,
            idempotencyKey: 'create' in a.txn ? a.txn.create.idempotencyKey : undefined,
            initiatedByType: a.actor.type, initiatedByStaffId: a.actor.type === ActorType.STAFF ? a.actor.id : undefined,
            processedAt: now, ...breakdown,
            metadata: { method: 'create' in a.txn ? a.txn.create.method : undefined, ...excessMeta } as Prisma.InputJsonObject,
          },
          select,
        });

    if (allocations.length > 0) {
      await tx.paymentAllocation.createMany({
        data: allocations.map((x) => ({
          transactionId: payment.id, scheduleId: x.id,
          principalAmount: money(x.principal), interestAmount: money(x.interest), feeAmount: money(x.fee), penaltyAmount: money(x.penalty),
        })),
      });
    }

    let newStatus: LoanStatus = loan.status;
    let closed = false;
    if (live) {
      const stillOwing = await tx.repaymentSchedule.count({ where: { loanId: a.loanId, status: { in: [...UNPAID_INSTALLMENT] } } });
      closed = stillOwing === 0;
      if (closed) {
        newStatus = LoanStatus.CLOSED;
        await transitionLoan(tx, {
          loanId: a.loanId, from: [LoanStatus.DISBURSED, LoanStatus.DEFAULTED], to: LoanStatus.CLOSED,
          actor: { type: a.actor.type, staffId: a.actor.type === ActorType.STAFF ? a.actor.id : undefined }, reason: 'Fully repaid', data: { closedAt: now },
        });
      } else if (loan.status === LoanStatus.DEFAULTED) {
        // Defaulted loans return to normal once nothing is overdue any more.
        const late = await tx.repaymentSchedule.count({ where: { loanId: a.loanId, status: InstallmentStatus.OVERDUE } });
        if (late === 0) {
          newStatus = LoanStatus.DISBURSED;
          await transitionLoan(tx, {
            loanId: a.loanId, from: [LoanStatus.DEFAULTED], to: LoanStatus.DISBURSED,
            actor: { type: a.actor.type, staffId: a.actor.type === ActorType.STAFF ? a.actor.id : undefined }, reason: 'Arrears cleared',
          });
        }
      }
    }

    await notifyBorrower(tx, {
      borrowerId: loan.borrowerId, type: NotificationType.REPAYMENT_RECEIVED, key: `payment:${payment.id}`,
      title: closed ? 'Loan fully repaid' : 'Payment received',
      message: closed
        ? `We received ${money(a.amount)} ${loan.currency}. Loan ${loan.loanNumber} is fully repaid. Thank you!`
        : `We received ${money(a.amount)} ${loan.currency} for loan ${loan.loanNumber}.`,
    });
    await writeAudit(tx, {
      actorType: a.actor.type, actorId: a.actor.id, ipAddress: a.actor.ip,
      action: a.actor.type === ActorType.STAFF ? 'REPAYMENT_RECORDED' : 'PAYMENT_SETTLED', entityType: 'Loan', entityId: a.loanId,
      after: { reference: payment.reference, amount: money(a.amount) },
    });
    if (excess.gt(0)) {
      await writeAudit(tx, { actorType: ActorType.SYSTEM, action: 'PAYMENT_EXCESS', entityType: 'Transaction', entityId: payment.id, after: { excess: money(excess) } });
    }

    return {
      transaction: payment, loanStatus: newStatus, outstandingAfter: money(outstanding.minus(applied)),
      excess: excess.gt(0) ? money(excess) : null,
      allocations: allocations.map((x) => ({ installmentNumber: x.installmentNumber, amount: money(x.total), fullyPaid: x.fullyPaid })),
    };
  }

  private async findReplay(loanId: string, key: string) {
    const existing = await this.prisma.transaction.findUnique({
      where: { idempotencyKey: key },
      select: { id: true, loanId: true, reference: true, amount: true, status: true, createdAt: true },
    });
    if (!existing) return null;
    if (existing.loanId !== loanId) throw new ConflictException('This idempotency key was already used for a different loan');
    const { loanId: _omit, ...transaction } = existing;
    return { replayed: true, transaction };
  }
}
