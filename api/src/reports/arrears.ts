
import { Decimal } from '@prisma/client/runtime/index-browser';
import { daysOverdue } from '../loans/overdue-rules.js';

export type Bucket = '1-30' | '31-60' | '61-90' | '90+';
export const BUCKETS: Bucket[] = ['1-30', '31-60', '61-90', '90+'];
export const bucketFor = (days: number): Bucket => (days <= 30 ? '1-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '90+');

/** One OVERDUE installment and what is still unpaid on it. */
export interface OverdueRow { loanId: string; dueDate: Date; unpaid: Decimal }

export interface LoanAging { loanId: string; daysPastDue: number; overdueAmount: Decimal; outstanding: Decimal; bucket: Bucket }

/** A loan's age is that of its OLDEST overdue installment (the usual "days past due"). */
export function ageLoans(rows: OverdueRow[], outstandingByLoan: Map<string, Decimal>, today: Date): LoanAging[] {
  const byLoan = new Map<string, { days: number; overdue: Decimal }>();
  for (const r of rows) {
    const cur = byLoan.get(r.loanId) ?? { days: 0, overdue: new Decimal(0) };
    cur.days = Math.max(cur.days, daysOverdue(r.dueDate, today));
    cur.overdue = cur.overdue.plus(r.unpaid);
    byLoan.set(r.loanId, cur);
  }
  return [...byLoan.entries()]
    .filter(([, v]) => v.days >= 1)
    .map(([loanId, v]) => ({
      loanId, daysPastDue: v.days, overdueAmount: v.overdue,
      outstanding: outstandingByLoan.get(loanId) ?? new Decimal(0), bucket: bucketFor(v.days),
    }))
    .sort((a, b) => b.daysPastDue - a.daysPastDue);
}

/** PAR = outstanding balance of loans that are late, as a % of the whole outstanding portfolio. */
export function summarize(aging: LoanAging[], totalOutstanding: Decimal) {
  const atRisk = aging.reduce((s, l) => s.plus(l.outstanding), new Decimal(0));
  return {
    par: totalOutstanding.gt(0) ? atRisk.div(totalOutstanding).times(100).toDecimalPlaces(1).toNumber() : null,
    buckets: BUCKETS.map((bucket) => {
      const inBucket = aging.filter((l) => l.bucket === bucket);
      return {
        bucket, loans: inBucket.length,
        overdueAmount: inBucket.reduce((s, l) => s.plus(l.overdueAmount), new Decimal(0)),
        outstanding: inBucket.reduce((s, l) => s.plus(l.outstanding), new Decimal(0)),
      };
    }),
  };
}
