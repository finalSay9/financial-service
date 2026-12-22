import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ActorType, InstallmentStatus, LoanStatus, NotificationType, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoanReasonDto, RefundExcessDto, WaivePenaltyDto } from './dto/loan-adjustments.dto.js';
import { applyWaiver } from './adjustments.js';
import { d, lockLoan, money, notifyBorrower, settleLoanStatus } from './loan-helpers.js';
import { asObject, newReference } from './repayments.service.js';

const LIVE: LoanStatus[] = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];
interface Staff { id: string; ip?: string }

/** Staff corrections to money owed. Each one leaves a ledger row (a Transaction) and an audit entry. */
@Injectable()
export class AdjustmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async waivePenalty(loanId: string, installmentNumber: number, dto: WaivePenaltyDto, staff: Staff) {
    return this.prisma.$transaction(async (tx) => {
      await lockLoan(tx, loanId);

      const loan = await tx.loan.findFirst({ where: { id: loanId, deletedAt: null }, select: { status: true, loanNumber: true, borrowerId: true, currency: true } });
      if (!loan) throw new NotFoundException('Loan not found');
      if (!LIVE.includes(loan.status)) throw new ConflictException('Late fees can only be waived on a disbursed loan');

      const row = await tx.repaymentSchedule.findUnique({ where: { loanId_installmentNumber: { loanId, installmentNumber } } });
      if (!row) throw new NotFoundException('Installment not found');
      if (row.status === InstallmentStatus.PAID || row.status === InstallmentStatus.WAIVED) throw new ConflictException('This installment is already settled');

      const w = applyWaiver(
        { baseAmountDue: d(row.baseAmountDue), penaltyAmount: d(row.penaltyAmount), penaltyPaid: d(row.penaltyPaid), amountPaid: d(row.amountPaid) },
        dto.amount === undefined ? undefined : d(dto.amount),
      );
      if (!w.ok) throw new BadRequestException(w.reason);

      const now = new Date();
      await tx.repaymentSchedule.update({
        where: { id: row.id },
        data: {
          penaltyAmount: money(w.newPenalty), amountDue: money(w.amountDue), remainingBalance: money(w.left),
          ...(w.paidNow && { status: InstallmentStatus.PAID, paidAt: now }),
        },
      });

      // The ledger row: not cash, but a recorded reduction in what is owed.
      const adjustment = await tx.transaction.create({
        data: {
          loanId, type: TransactionType.ADJUSTMENT, status: TransactionStatus.SUCCESS, amount: money(w.waive), penaltyAmount: money(w.waive),
          reference: newReference('ADJ'), initiatedByType: ActorType.STAFF, initiatedByStaffId: staff.id, processedAt: now,
          metadata: { kind: 'LATE_FEE_WAIVER', installmentNumber, reason: dto.reason },
        },
        select: { id: true, reference: true },
      });

      const settled = await settleLoanStatus(tx, {
        loanId, current: loan.status, now, closedReason: 'Fully repaid (late fee waived)', actor: { type: ActorType.STAFF, staffId: staff.id },
      });

      await notifyBorrower(tx, {
        borrowerId: loan.borrowerId, type: NotificationType.PENALTY_ASSESSED, key: `waive:${adjustment.id}`,
        title: 'Late fee waived',
        message: `A late fee of ${money(w.waive)} ${loan.currency} was waived on installment ${installmentNumber} of loan ${loan.loanNumber}.`,
      });
      await writeAudit(tx, {
        actorType: ActorType.STAFF, actorId: staff.id, ipAddress: staff.ip, action: 'LATE_FEE_WAIVED', entityType: 'Loan', entityId: loanId,
        after: { installmentNumber, waived: money(w.waive), reason: dto.reason, reference: adjustment.reference },
      });

      return { reference: adjustment.reference, waived: money(w.waive), newPenalty: money(w.newPenalty), installmentPaid: w.paidNow, loanStatus: settled.status };
    });
  }

  /**
   * Records that staff sent back money collected in excess. This does NOT move money: you send the
   * refund yourself (mobile money, bank, cash) and then record it here so the books and the flag agree.
   */
  async refundExcess(loanId: string, transactionId: string, dto: RefundExcessDto, staff: Staff) {
    return this.prisma.$transaction(async (tx) => {
      await lockLoan(tx, loanId);

      const t = await tx.transaction.findFirst({
        where: { id: transactionId, loanId, type: TransactionType.REPAYMENT, status: TransactionStatus.SUCCESS },
        select: { id: true, metadata: true },
      });
      if (!t) throw new NotFoundException('Payment not found');

      const meta = asObject(t.metadata);
      if (typeof meta.excess !== 'string') throw new BadRequestException('This payment has no excess to refund');
      if (meta.excessRefunded) throw new ConflictException('This excess was already refunded');

      const now = new Date();
      const refund = await tx.transaction.create({
        data: {
          loanId, type: TransactionType.REFUND, status: TransactionStatus.SUCCESS, amount: meta.excess,
          reference: newReference('REF'), providerRef: dto.providerRef, initiatedByType: ActorType.STAFF, initiatedByStaffId: staff.id, processedAt: now,
          metadata: { refundOf: t.id, method: dto.method },
        },
        select: { reference: true },
      });
      await tx.transaction.update({
        where: { id: t.id },
        data: { metadata: { ...meta, excessRefunded: true, excessRefundedAt: now.toISOString(), excessRefundReference: refund.reference } as Prisma.InputJsonObject },
      });
      await writeAudit(tx, {
        actorType: ActorType.STAFF, actorId: staff.id, ipAddress: staff.ip, action: 'EXCESS_REFUNDED', entityType: 'Transaction', entityId: t.id,
        after: { amount: meta.excess, reference: refund.reference, method: dto.method },
      });
      return { reference: refund.reference, amount: meta.excess };
    });
  }
}
