
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ActorType, InstallmentStatus, LoanStatus, NotificationType, Prisma } from '../generated/prisma/client.js';
import { LoanQuote, LoanTerms } from './loan-calculator.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

/** A borrower may hold only ONE loan in these states at a time. */
export const OPEN_STATUSES: LoanStatus[] = [
  LoanStatus.PENDING, LoanStatus.UNDER_REVIEW, LoanStatus.APPROVED, LoanStatus.DISBURSED,
];
export const UNPAID_INSTALLMENT = ['PENDING', 'PARTIALLY_PAID', 'OVERDUE'] as const;

export const d = (v: { toString(): string } | string | number) => new Decimal(v.toString());
export const money = (v: Decimal) => v.toFixed(2);

export function todayUtc(): Date {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}

/** Rebuild the calculator input from a loan's own snapshot (never from the live product). */
export function termsFromLoan(l: {
  amount: Prisma.Decimal; interestRate: Prisma.Decimal; interestType: LoanTerms['interestType'];
  termValue: number; termUnit: LoanTerms['termUnit']; repaymentFrequency: LoanTerms['repaymentFrequency'];
  processingFeeType: LoanTerms['processingFeeType']; processingFeeAmount: Prisma.Decimal; processingFeeRate: Prisma.Decimal;
}): LoanTerms {
  return {
    principal: d(l.amount), interestRate: d(l.interestRate), interestType: l.interestType,
    termValue: l.termValue, termUnit: l.termUnit, repaymentFrequency: l.repaymentFrequency,
    processingFeeType: l.processingFeeType, processingFeeAmount: d(l.processingFeeAmount), processingFeeRate: d(l.processingFeeRate),
  };
}

/** JSON-friendly quote: money as "123.45" strings, dates as ISO. */
export function quoteView(q: LoanQuote) {
  return {
    numberOfInstallments: q.numberOfInstallments,
    processingFee: money(q.processingFee),
    totalInterest: money(q.totalInterest),
    totalFees: money(q.totalFees),
    totalPayable: money(q.totalPayable),
    installments: q.installments.map((i) => ({
      installmentNumber: i.installmentNumber, dueDate: i.dueDate.toISOString(),
      principal: money(i.principal), interest: money(i.interest), fee: money(i.fee), total: money(i.total),
    })),
  };
}

export function summarizeSchedule(rows: { installmentNumber: number; dueDate: Date; amountDue: Prisma.Decimal; amountPaid: Prisma.Decimal }[]) {
  let paid = new Decimal(0);
  let outstanding = new Decimal(0);
  let next: (typeof rows)[number] | undefined;
  for (const r of rows) {
    paid = paid.plus(d(r.amountPaid));
    const left = d(r.amountDue).minus(d(r.amountPaid));
    if (left.gt(0)) {
      outstanding = outstanding.plus(left);
      next ??= r;
    }
  }
  return {
    totalPaid: money(paid),
    outstanding: money(outstanding),
    nextDue: next ? { installmentNumber: next.installmentNumber, dueDate: next.dueDate, amount: money(d(next.amountDue).minus(d(next.amountPaid))) } : null,
  };
}

export const LOAN_LIST_SELECT = {
  id: true, loanNumber: true, amount: true, currency: true, status: true, purpose: true,
  totalPayable: true, termValue: true, termUnit: true, numberOfInstallments: true,
  repaymentFrequency: true, interestRate: true, createdAt: true, firstPaymentDueAt: true, maturityDate: true,
  product: { select: { id: true, name: true } },
} satisfies Prisma.LoanSelect;

export const SCHEDULE_SELECT = {
  installmentNumber: true, dueDate: true, principalAmount: true, interestAmount: true, feeAmount: true,
  penaltyAmount: true, penaltyPaid: true, amountDue: true, amountPaid: true, remainingBalance: true, status: true, paidAt: true,
} satisfies Prisma.RepaymentScheduleSelect;

export const LOAN_DETAIL_SELECT = {
  ...LOAN_LIST_SELECT,
  notes: true, interestType: true, totalInterest: true, totalFees: true, rejectionReason: true,
  processingFeeType: true, processingFeeAmount: true, processingFeeRate: true,
  approvedAt: true, disbursedAt: true, closedAt: true,
  repayments: { orderBy: { installmentNumber: 'asc' }, select: SCHEDULE_SELECT },
  statusHistory: { orderBy: { createdAt: 'asc' }, select: { toStatus: true, reason: true, createdAt: true } },
} satisfies Prisma.LoanSelect;

/**
 * The ONLY way a loan changes status. It checks the move is allowed, claims the row so two requests
 * can't both win, and writes the history row, all inside the caller's transaction.
 */
export async function transitionLoan(
  tx: Prisma.TransactionClient,
  a: {
    loanId: string; from: LoanStatus[]; to: LoanStatus;
    actor: { type: ActorType; staffId?: string };
    reason?: string; data?: Prisma.LoanUncheckedUpdateManyInput;
  },
): Promise<LoanStatus> {
  const loan = await tx.loan.findUnique({ where: { id: a.loanId }, select: { status: true } });
  if (!loan) throw new NotFoundException('Loan not found');
  if (!a.from.includes(loan.status)) {
    throw new ConflictException(`This loan is ${loan.status.toLowerCase().replace('_', ' ')} and cannot be moved to ${a.to.toLowerCase().replace('_', ' ')}`);
  }

  const claimed = await tx.loan.updateMany({
    where: { id: a.loanId, status: loan.status },
    data: { ...a.data, status: a.to, version: { increment: 1 } },
  });
  if (claimed.count === 0) throw new ConflictException('The loan was changed by someone else. Refresh and try again.');

  await tx.loanStatusHistory.create({
    data: {
      loanId: a.loanId, fromStatus: loan.status, toStatus: a.to,
      actorType: a.actor.type, actorStaffId: a.actor.staffId, reason: a.reason,
    },
  });
  return loan.status;
}

export function notifyBorrower(
  tx: Pick<Prisma.TransactionClient, 'notification'>,
  n: { borrowerId: string; type: NotificationType; title: string; message: string; key: string; data?: Prisma.InputJsonValue },
) {
  return tx.notification.create({
    data: { borrowerId: n.borrowerId, type: n.type, title: n.title, message: n.message, data: n.data, idempotencyKey: n.key },
  });
}

/** Row lock: payments and the overdue sweep on the same loan run one after the other, never together. */
export function lockLoan(tx: Prisma.TransactionClient, loanId: string) {
  return tx.$queryRaw`SELECT id FROM loans WHERE id = ${loanId} FOR UPDATE`;
}

/**
 * After money or a waiver changes what is owed: close the loan if nothing is left, or lift DEFAULTED
 * once nothing is overdue any more. Call inside the transaction that changed the balances.
 */
export async function settleLoanStatus(
  tx: Prisma.TransactionClient,
  a: { loanId: string; current: LoanStatus; actor: { type: ActorType; staffId?: string }; now: Date; closedReason: string },
): Promise<{ status: LoanStatus; closed: boolean }> {
  const stillOwing = await tx.repaymentSchedule.count({ where: { loanId: a.loanId, status: { in: [...UNPAID_INSTALLMENT] } } });
  if (stillOwing === 0) {
    await transitionLoan(tx, {
      loanId: a.loanId, from: [LoanStatus.DISBURSED, LoanStatus.DEFAULTED], to: LoanStatus.CLOSED,
      actor: a.actor, reason: a.closedReason, data: { closedAt: a.now },
    });
    return { status: LoanStatus.CLOSED, closed: true };
  }
  if (a.current === LoanStatus.DEFAULTED) {
    const late = await tx.repaymentSchedule.count({ where: { loanId: a.loanId, status: InstallmentStatus.OVERDUE } });
    if (late === 0) {
      await transitionLoan(tx, { loanId: a.loanId, from: [LoanStatus.DEFAULTED], to: LoanStatus.DISBURSED, actor: a.actor, reason: 'Arrears cleared' });
      return { status: LoanStatus.DISBURSED, closed: false };
    }
  }
  return { status: a.current, closed: false };
}
