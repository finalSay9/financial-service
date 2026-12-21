import { Decimal } from "@prisma/client/runtime/index-browser";


const DAY = 86_400_000;

export const startOfUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

/** Whole days between the due DATE and today. Due today = 0 = still on time. */
export const daysOverdue = (dueDate: Date, today: Date) =>
  Math.max(0, Math.floor((startOfUtcDay(today).getTime() - startOfUtcDay(dueDate).getTime()) / DAY));

export const isPastDue = (dueDate: Date, today: Date) => daysOverdue(dueDate, today) >= 1;

/** The grace period must fully pass first: with 3 days of grace, the fee starts on day 4. */
export const lateFeeApplies = (dueDate: Date, graceDays: number, today: Date) => daysOverdue(dueDate, today) > graceDays;

/** Percentage fees are taken on what is still unpaid of the scheduled amount (not on earlier penalties). */
export function computeLateFee(type: 'FIXED' | 'PERCENTAGE', amount: Decimal.Value, rate: Decimal.Value, unpaidBase: Decimal): Decimal {
  const fee = type === 'FIXED' ? new Decimal(amount) : unpaidBase.times(rate).div(100);
  return fee.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Loans with an installment due on or before this date are in default. null = feature switched off. */
export function defaultCutoff(today: Date, afterDays: number): Date | null {
  return afterDays > 0 ? new Date(startOfUtcDay(today).getTime() - afterDays * DAY) : null;
}
