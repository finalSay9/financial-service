import { Decimal } from "@prisma/client/runtime/index-browser";


// Own copy of Decimal: 40 digits of working precision, round-half-up (what people expect for money).
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type InterestType = 'FLAT' | 'REDUCING_BALANCE';
export type TermUnit = 'WEEKS' | 'MONTHS';
export type RepaymentFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type FeeType = 'FIXED' | 'PERCENTAGE';

/**
 * CONVENTIONS (change them here, in one place):
 *  - interestRate is an ANNUAL percentage (APR).
 *  - FLAT: interest = principal x rate x term-in-years, charged on the original principal.
 *  - REDUCING_BALANCE: equal payments (annuity) at rate / periods-per-year, interest on the outstanding balance.
 *  - The processing fee is repaid with the installments (split evenly), not deducted from the payout.
 *  - Rounding: every amount is rounded to 2 decimals; the LAST installment absorbs leftover cents,
 *    so the schedule always sums to exactly the quoted totals.
 */
export const PERIODS_PER_YEAR = { WEEKLY: 52, BIWEEKLY: 26, MONTHLY: 12 } as const;

export interface LoanTerms {
  principal: Decimal.Value;
  interestRate: Decimal.Value;
  interestType: InterestType;
  termValue: number;
  termUnit: TermUnit;
  repaymentFrequency: RepaymentFrequency;
  processingFeeType: FeeType;
  processingFeeAmount: Decimal.Value;
  processingFeeRate: Decimal.Value;
}

export interface ScheduleRow {
  installmentNumber: number;
  dueDate: Date;
  principal: Decimal;
  interest: Decimal;
  fee: Decimal;
  total: Decimal;
}

export interface LoanQuote {
  numberOfInstallments: number;
  processingFee: Decimal;
  totalInterest: Decimal;
  totalFees: Decimal;
  totalPayable: Decimal;
  installments: ScheduleRow[];
}

const cents = (v: Decimal) => v.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export function installmentCount(termValue: number, termUnit: TermUnit, freq: RepaymentFrequency): number {
  const weeks = termUnit === 'WEEKS' ? termValue : (termValue * 52) / 12;
  const months = termUnit === 'MONTHS' ? termValue : (termValue * 12) / 52;
  const n = freq === 'WEEKLY' ? weeks : freq === 'BIWEEKLY' ? weeks / 2 : months;
  return Math.max(1, Math.round(n));
}

function termInYears(termValue: number, termUnit: TermUnit): Decimal {
  return new D(termValue).div(termUnit === 'MONTHS' ? 12 : 52);
}

/** Splits `total` into n parts of 2 decimals that sum to exactly `total`; the last part takes the remainder. */
function splitEvenly(total: Decimal, n: number): Decimal[] {
  const base = total.div(n).toDecimalPlaces(2, Decimal.ROUND_DOWN);
  const parts: Decimal[] = Array.from({ length: n }, () => base);
  parts[n - 1] = total.minus(base.times(n - 1));
  return parts;
}

/** Due date k periods after `start`. Monthly dates clamp to month end (31 Jan + 1 month = 28/29 Feb). */
export function dueDateFor(start: Date, freq: RepaymentFrequency, k: number): Date {
  const day = 86_400_000;
  if (freq === 'WEEKLY') return new Date(start.getTime() + 7 * k * day);
  if (freq === 'BIWEEKLY') return new Date(start.getTime() + 14 * k * day);

  const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + k, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(start.getUTCDate(), lastDay));
  return first;
}

export function quoteLoan(t: LoanTerms, startDate: Date): LoanQuote {
  const principal = new D(t.principal);
  const rate = new D(t.interestRate);
  const n = installmentCount(t.termValue, t.termUnit, t.repaymentFrequency);

  const processingFee =
    t.processingFeeType === 'FIXED'
      ? cents(new D(t.processingFeeAmount))
      : cents(principal.times(t.processingFeeRate).div(100));
  const fees = splitEvenly(processingFee, n);

  let principals: Decimal[];
  let interests: Decimal[];

  if (t.interestType === 'FLAT') {
    const totalInterest = cents(principal.times(rate).div(100).times(termInYears(t.termValue, t.termUnit)));
    principals = splitEvenly(principal, n);
    interests = splitEvenly(totalInterest, n);
  } else {
    const r = rate.div(100).div(PERIODS_PER_YEAR[t.repaymentFrequency]);
    const payment = cents(
      r.isZero() ? principal.div(n) : principal.times(r).div(new D(1).minus(new D(1).plus(r).pow(-n))),
    );

    principals = [];
    interests = [];
    let balance = principal;
    for (let k = 1; k <= n; k++) {
      const interest = cents(balance.times(r));
      let part = k === n ? balance : cents(payment.minus(interest));
      if (part.gt(balance)) part = balance;
      balance = balance.minus(part);
      principals.push(part);
      interests.push(interest);
    }
  }

  const installments: ScheduleRow[] = principals.map((p, i) => ({
    installmentNumber: i + 1,
    dueDate: dueDateFor(startDate, t.repaymentFrequency, i + 1),
    principal: p,
    interest: interests[i],
    fee: fees[i],
    total: p.plus(interests[i]).plus(fees[i]),
  }));

  const sum = (f: (r: ScheduleRow) => Decimal) => installments.reduce((a, r) => a.plus(f(r)), new D(0));
  return {
    numberOfInstallments: n,
    processingFee,
    totalInterest: sum((r) => r.interest),
    totalFees: sum((r) => r.fee),
    totalPayable: sum((r) => r.total),
    installments,
  };
}
