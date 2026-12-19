import { Decimal } from "@prisma/client/runtime/index-browser";


/** What is still owed on one installment, by component. */
export interface OwedInstallment {
  id: string;
  installmentNumber: number;
  penalty: Decimal;
  fee: Decimal;
  interest: Decimal;
  principal: Decimal;
}

export interface Allocation {
  id: string;
  installmentNumber: number;
  penalty: Decimal;
  fee: Decimal;
  interest: Decimal;
  principal: Decimal;
  total: Decimal;
  fullyPaid: boolean;
}

/**
 * Waterfall: oldest installment first; inside an installment: penalty, fee, interest, principal.
 * Anything left after every installment is `unallocated` (the caller rejects overpayments).
 */
export function allocatePayment(amount: Decimal.Value, owed: OwedInstallment[]) {
  let remaining = new Decimal(amount);
  const allocations: Allocation[] = [];

  for (const inst of [...owed].sort((a, b) => a.installmentNumber - b.installmentNumber)) {
    if (remaining.lte(0)) break;

    const take = (due: Decimal) => {
      const x = Decimal.min(remaining, due);
      remaining = remaining.minus(x);
      return x;
    };
    const penalty = take(inst.penalty);
    const fee = take(inst.fee);
    const interest = take(inst.interest);
    const principal = take(inst.principal);

    const total = penalty.plus(fee).plus(interest).plus(principal);
    if (total.isZero()) continue;

    const due = inst.penalty.plus(inst.fee).plus(inst.interest).plus(inst.principal);
    allocations.push({
      id: inst.id, installmentNumber: inst.installmentNumber,
      penalty, fee, interest, principal, total, fullyPaid: total.equals(due),
    });
  }
  return { allocations, unallocated: remaining };
}
