import { Decimal } from "@prisma/client/runtime/index-browser";


export type WaiverResult =
  | { ok: true; waive: Decimal; newPenalty: Decimal; amountDue: Decimal; left: Decimal; paidNow: boolean }
  | { ok: false; reason: string };

/**
 * Waiving a late fee lowers the penalty and what the installment now owes.
 * Invariant kept: amountDue = baseAmountDue + penalty. Only the UNPAID part of a fee can be waived,
 * because a fee the borrower already paid is not ours to cancel here (that would be a refund).
 */
export function applyWaiver(
  row: { baseAmountDue: Decimal; penaltyAmount: Decimal; penaltyPaid: Decimal; amountPaid: Decimal },
  requested?: Decimal,
): WaiverResult {
  const unpaid = row.penaltyAmount.minus(row.penaltyPaid);
  if (unpaid.lte(0)) return { ok: false, reason: 'This installment has no unpaid late fee' };

  const waive = requested ?? unpaid;
  if (waive.lte(0)) return { ok: false, reason: 'The amount to waive must be greater than zero' };
  if (waive.gt(unpaid)) return { ok: false, reason: `Only ${unpaid.toFixed(2)} of late fee is unpaid` };

  const newPenalty = row.penaltyAmount.minus(waive);
  const amountDue = row.baseAmountDue.plus(newPenalty);
  const left = Decimal.max(amountDue.minus(row.amountPaid), 0);
  return { ok: true, waive, newPenalty, amountDue, left, paidNow: left.isZero() };
}
