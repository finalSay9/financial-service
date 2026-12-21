import { Injectable } from '@nestjs/common';
import { InstallmentStatus, KycStatus, LoanStatus, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/index.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { startOfUtcDay } from '../loans/overdue-rules.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

const DAY = 86_400_000;
const LIVE = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];
const UNPAID = [InstallmentStatus.PENDING, InstallmentStatus.PARTIALLY_PAID, InstallmentStatus.OVERDUE];
const dec = (v: Prisma.Decimal | null | undefined) => new Decimal((v ?? 0).toString());
const fmt = (v: Decimal) => v.toFixed(2);

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Portfolio numbers for the staff dashboard. Single-currency: everything is filtered to the
   * currency of the oldest active product, because adding USD to MWK would be meaningless.
   */
  async overview() {
    const now = new Date();
    const today = startOfUtcDay(now);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const next7 = new Date(today.getTime() + 7 * DAY);
    const back30 = new Date(today.getTime() - 30 * DAY);
    const weeksFrom = new Date(today.getTime() + DAY - 42 * DAY); // 6 rolling weeks ending today

    const currency = (await this.prisma.loanProduct.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' }, select: { currency: true } }))?.currency ?? 'USD';
    const live = { status: { in: LIVE }, currency, deletedAt: null };

    const [active, unpaid, overdue, dueSoon, disbursed, collected, window30, pendingApps, awaiting, kycOpen, payments] = await Promise.all([
      this.prisma.loan.count({ where: live }),
      this.prisma.repaymentSchedule.aggregate({ _sum: { amountDue: true, amountPaid: true }, where: { status: { in: UNPAID }, loan: live } }),
      this.prisma.repaymentSchedule.aggregate({ _sum: { amountDue: true, amountPaid: true }, _count: { _all: true }, where: { status: InstallmentStatus.OVERDUE, loan: live } }),
      this.prisma.repaymentSchedule.aggregate({ _sum: { amountDue: true, amountPaid: true }, _count: { _all: true }, where: { status: { in: UNPAID }, dueDate: { gte: today, lt: next7 }, loan: live } }),
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { type: TransactionType.DISBURSEMENT, status: TransactionStatus.SUCCESS, createdAt: { gte: monthStart }, loan: { currency } } }),
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { type: TransactionType.REPAYMENT, status: TransactionStatus.SUCCESS, createdAt: { gte: monthStart }, loan: { currency } } }),
      this.prisma.repaymentSchedule.aggregate({ _sum: { amountDue: true, amountPaid: true }, where: { dueDate: { gte: back30, lt: today }, status: { not: InstallmentStatus.WAIVED }, loan: { currency, status: { in: [...LIVE, LoanStatus.CLOSED] }, deletedAt: null } } }),
      this.prisma.loan.count({ where: { status: { in: [LoanStatus.PENDING, LoanStatus.UNDER_REVIEW] }, deletedAt: null } }),
      this.prisma.loan.count({ where: { status: LoanStatus.APPROVED, deletedAt: null } }),
      this.prisma.kycVerification.count({ where: { status: { in: [KycStatus.PENDING, KycStatus.NEEDS_REVIEW] } } }),
      this.prisma.transaction.findMany({ where: { type: TransactionType.REPAYMENT, status: TransactionStatus.SUCCESS, createdAt: { gte: weeksFrom }, loan: { currency } }, select: { amount: true, createdAt: true } }),
    ]);

    const left = (a: { _sum: { amountDue: Prisma.Decimal | null; amountPaid: Prisma.Decimal | null } }) => dec(a._sum.amountDue).minus(dec(a._sum.amountPaid));

    const dueInWindow = dec(window30._sum.amountDue);
    const rate = dueInWindow.gt(0) ? Decimal.min(100, dec(window30._sum.amountPaid).div(dueInWindow).times(100)).toDecimalPlaces(1).toNumber() : null;

    // Six rolling 7-day buckets, oldest first, the last one ending today.
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const start = new Date(today.getTime() + DAY - (6 - i) * 7 * DAY);
      return { start, total: new Decimal(0) };
    });
    for (const p of payments) {
      const idx = Math.floor((p.createdAt.getTime() - weeksFrom.getTime()) / (7 * DAY));
      if (idx >= 0 && idx < 6) buckets[idx].total = buckets[idx].total.plus(dec(p.amount));
    }

    return {
      currency,
      activeLoans: active,
      outstanding: fmt(left(unpaid)),
      disbursedThisMonth: fmt(dec(disbursed._sum.amount)),
      collectedThisMonth: fmt(dec(collected._sum.amount)),
      collectionRate: rate, // % of what was due in the last 30 days that has been paid; null = nothing was due
      overdue: { count: overdue._count._all, amount: fmt(left(overdue)) },
      dueNext7Days: { count: dueSoon._count._all, amount: fmt(left(dueSoon)) },
      queues: { pendingApplications: pendingApps, awaitingDisbursement: awaiting, kycReview: kycOpen },
      weeklyCollections: buckets.map((b) => ({ weekStart: b.start.toISOString().slice(0, 10), amount: fmt(b.total) })),
    };
  }
}
