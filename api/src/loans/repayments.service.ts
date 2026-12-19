import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ActorType, InstallmentStatus, LoanStatus, NotificationType, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/index.js';
import { writeAudit } from '../common/audit.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RecordPaymentDto } from './dto/record-payment.dto.js';
import { d, money, notifyBorrower, transitionLoan, UNPAID_INSTALLMENT } from './loan-helpers.js';
import { allocatePayment } from './payment-allocator.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

interface Staff { id: string; ip?: string }

@Injectable()
export class RepaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(loanId: string, dto: RecordPaymentDto, staff: Staff) {
    // A repeated idempotency key returns the original payment instead of charging twice.
    const replay = await this.findReplay(loanId, dto.idempotencyKey);
    if (replay) return replay;

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize payments on the same loan: no two can allocate against the same installments at once.
        await tx.$queryRaw`SELECT id FROM loans WHERE id = ${loanId} FOR UPDATE`;

        const loan = await tx.loan.findFirst({ where: { id: loanId, deletedAt: null }, select: { id: true, status: true, loanNumber: true, borrowerId: true, currency: true } });
        if (!loan) throw new NotFoundException('Loan not found');
        if (loan.status !== LoanStatus.DISBURSED && loan.status !== LoanStatus.DEFAULTED) {
          throw new ConflictException('Payments can only be recorded on a disbursed loan');
        }

        const rows = await tx.repaymentSchedule.findMany({
          where: { loanId, status: { in: [...UNPAID_INSTALLMENT] } },
          orderBy: { installmentNumber: 'asc' },
        });

        const owed = rows.map((r) => ({
          id: r.id, installmentNumber: r.installmentNumber,
          penalty: d(r.penaltyAmount).minus(d(r.penaltyPaid)), fee: d(r.feeAmount).minus(d(r.feePaid)),
          interest: d(r.interestAmount).minus(d(r.interestPaid)), principal: d(r.principalAmount).minus(d(r.principalPaid)),
        }));
        const outstanding = owed.reduce((a, o) => a.plus(o.penalty).plus(o.fee).plus(o.interest).plus(o.principal), new Decimal(0));
        const amount = d(dto.amount);
        if (amount.gt(outstanding)) {
          throw new BadRequestException(`Payment of ${money(amount)} is more than the outstanding balance of ${money(outstanding)} ${loan.currency}`);
        }

        const { allocations } = allocatePayment(amount, owed);
        const byId = new Map(rows.map((r) => [r.id, r]));
        const now = new Date();

        for (const a of allocations) {
          const row = byId.get(a.id)!;
          const amountPaid = d(row.amountPaid).plus(a.total);
          const left = Decimal.max(d(row.amountDue).minus(amountPaid), 0);
          const paid = left.isZero();
          await tx.repaymentSchedule.update({
            where: { id: a.id },
            data: {
              penaltyPaid: money(d(row.penaltyPaid).plus(a.penalty)), feePaid: money(d(row.feePaid).plus(a.fee)),
              interestPaid: money(d(row.interestPaid).plus(a.interest)), principalPaid: money(d(row.principalPaid).plus(a.principal)),
              amountPaid: money(amountPaid), remainingBalance: money(left),
              status: paid ? InstallmentStatus.PAID : InstallmentStatus.PARTIALLY_PAID, paidAt: paid ? now : undefined,
            },
          });
        }

        const sum = (f: (a: (typeof allocations)[number]) => Decimal) => allocations.reduce((t, a) => t.plus(f(a)), new Decimal(0));
        const payment = await tx.transaction.create({
          data: {
            loanId, type: TransactionType.REPAYMENT, status: TransactionStatus.SUCCESS, amount: money(amount),
            reference: `TXN-${now.getTime().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`,
            providerRef: dto.providerRef, idempotencyKey: dto.idempotencyKey,
            initiatedByType: ActorType.STAFF, initiatedByStaffId: staff.id, processedAt: now,
            principalAmount: money(sum((a) => a.principal)), interestAmount: money(sum((a) => a.interest)),
            feeAmount: money(sum((a) => a.fee)), penaltyAmount: money(sum((a) => a.penalty)),
            metadata: { method: dto.method },
          },
          select: { id: true, reference: true, amount: true, status: true, createdAt: true },
        });

        await tx.paymentAllocation.createMany({
          data: allocations.map((a) => ({
            transactionId: payment.id, scheduleId: a.id,
            principalAmount: money(a.principal), interestAmount: money(a.interest), feeAmount: money(a.fee), penaltyAmount: money(a.penalty),
          })),
        });

        const stillOwing = await tx.repaymentSchedule.count({ where: { loanId, status: { in: [...UNPAID_INSTALLMENT] } } });
        const closed = stillOwing === 0;
        if (closed) {
          await transitionLoan(tx, {
            loanId, from: [LoanStatus.DISBURSED, LoanStatus.DEFAULTED], to: LoanStatus.CLOSED,
            actor: { type: ActorType.STAFF, staffId: staff.id }, reason: 'Fully repaid', data: { closedAt: now },
          });
        }

        await notifyBorrower(tx, {
          borrowerId: loan.borrowerId, type: NotificationType.REPAYMENT_RECEIVED, key: `payment:${payment.id}`,
          title: closed ? 'Loan fully repaid' : 'Payment received',
          message: closed
            ? `We received ${money(amount)} ${loan.currency}. Loan ${loan.loanNumber} is fully repaid. Thank you!`
            : `We received ${money(amount)} ${loan.currency} for loan ${loan.loanNumber}.`,
        });
        await writeAudit(tx, { actorType: ActorType.STAFF, actorId: staff.id, action: 'REPAYMENT_RECORDED', entityType: 'Loan', entityId: loanId, after: { reference: payment.reference, amount: money(amount), method: dto.method }, ipAddress: staff.ip });

        return {
          replayed: false, transaction: payment, loanStatus: closed ? LoanStatus.CLOSED : loan.status,
          outstandingAfter: money(outstanding.minus(amount)),
          allocations: allocations.map((a) => ({ installmentNumber: a.installmentNumber, amount: money(a.total), fullyPaid: a.fullyPaid })),
        };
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
