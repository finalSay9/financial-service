import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { ActorType, InstallmentStatus, LoanStatus, NotificationType } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { d, lockLoan, money, transitionLoan } from './loan-helpers.js';
import { computeLateFee, defaultCutoff, lateFeeApplies, startOfUtcDay } from './overdue-rules.js';

const LIVE = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];
const NOT_YET_LATE = [InstallmentStatus.PENDING, InstallmentStatus.PARTIALLY_PAID];

export interface SweepResult { markedOverdue: number; lateFeesAssessed: number; defaulted: number }

/**
 * Daily housekeeping. Every step claims its row before changing it, so running it twice
 * (a restart, two servers, the manual button) never double-charges anyone.
 */
@Injectable()
export class OverdueService {
  private readonly log = new Logger(OverdueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Cron('0 2 * * *', { timeZone: 'UTC' })
  async scheduled() {
    if (this.config.get<string>('SCHEDULER_ENABLED') === 'false') return;
    try {
      this.log.log(`Overdue sweep finished: ${JSON.stringify(await this.sweep())}`);
    } catch (error) {
      this.log.error('Overdue sweep failed', error instanceof Error ? error.stack : String(error));
    }
  }

  async runManually(staffId: string, ip?: string): Promise<SweepResult> {
    const result = await this.sweep();
    await writeAudit(this.prisma, { actorType: ActorType.STAFF, actorId: staffId, action: 'OVERDUE_SWEEP_RUN', entityType: 'System', entityId: 'overdue-sweep', after: result, ipAddress: ip });
    return result;
  }

  async sweep(now = new Date()): Promise<SweepResult> {
    const today = startOfUtcDay(now);
    const markedOverdue = await this.markOverdue(today);
    const lateFeesAssessed = await this.assessLateFees(today, now);
    const defaulted = await this.flagDefaults(today);
    return { markedOverdue, lateFeesAssessed, defaulted };
  }

  /** 1) Installments whose due date has passed become OVERDUE. */
  private async markOverdue(today: Date): Promise<number> {
    let total = 0;
    for (;;) {
      const rows = await this.prisma.repaymentSchedule.findMany({
        where: { status: { in: NOT_YET_LATE }, dueDate: { lt: today }, loan: { status: { in: LIVE }, deletedAt: null } },
        select: { id: true, loanId: true, installmentNumber: true, loan: { select: { borrowerId: true, loanNumber: true } } },
        orderBy: { dueDate: 'asc' }, take: 200,
      });
      if (rows.length === 0) break;

      let changed = 0;
      for (const r of rows) {
        const did = await this.prisma.$transaction(async (tx) => {
          await lockLoan(tx, r.loanId);
          const claim = await tx.repaymentSchedule.updateMany({ where: { id: r.id, status: { in: NOT_YET_LATE } }, data: { status: InstallmentStatus.OVERDUE } });
          if (claim.count === 0) return false;
          await tx.notification.createMany({
            skipDuplicates: true,
            data: [{
              borrowerId: r.loan.borrowerId, type: NotificationType.INSTALLMENT_OVERDUE, idempotencyKey: `overdue:${r.id}`,
              title: 'Payment overdue',
              message: `Installment ${r.installmentNumber} of loan ${r.loan.loanNumber} is overdue. Please pay as soon as you can to avoid late fees.`,
            }],
          });
          await writeAudit(tx, { actorType: ActorType.SYSTEM, action: 'INSTALLMENT_OVERDUE', entityType: 'RepaymentSchedule', entityId: r.id });
          return true;
        });
        if (did) changed++;
      }
      total += changed;
      if (changed === 0) break; // nothing moved: stop instead of looping forever
    }
    return total;
  }

  /** 2) Once the grace period is over, each overdue installment gets ONE late fee. */
  private async assessLateFees(today: Date, now: Date): Promise<number> {
    let total = 0;
    let cursor: string | undefined;
    for (;;) {
      const rows = await this.prisma.repaymentSchedule.findMany({
        where: { status: InstallmentStatus.OVERDUE, penaltyAssessedAt: null, loan: { status: { in: LIVE }, deletedAt: null } },
        select: { id: true, loanId: true, dueDate: true, loan: { select: { gracePeriodDays: true } } },
        orderBy: { id: 'asc' }, take: 200, ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      });
      if (rows.length === 0) break;
      cursor = rows[rows.length - 1].id;

      for (const r of rows) {
        if (lateFeeApplies(r.dueDate, r.loan.gracePeriodDays, today) && (await this.assessOne(r.id, r.loanId, now))) total++;
      }
    }
    return total;
  }

  private assessOne(id: string, loanId: string, now: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await lockLoan(tx, loanId);

      // Re-read under the lock: a payment may have landed since the batch was loaded.
      const row = await tx.repaymentSchedule.findUnique({
        where: { id },
        include: { loan: { select: { borrowerId: true, loanNumber: true, currency: true, lateFeeType: true, lateFeeAmount: true, lateFeeRate: true } } },
      });
      if (!row || row.penaltyAssessedAt || row.status !== InstallmentStatus.OVERDUE) return false;

      const unpaidBase = d(row.principalAmount).plus(d(row.interestAmount)).plus(d(row.feeAmount))
        .minus(d(row.principalPaid)).minus(d(row.interestPaid)).minus(d(row.feePaid));
      const fee = computeLateFee(row.loan.lateFeeType, d(row.loan.lateFeeAmount), d(row.loan.lateFeeRate), unpaidBase);
      const amountDue = d(row.baseAmountDue).plus(fee);

      // A zero fee is still recorded as "assessed" so this row is never looked at again.
      await tx.repaymentSchedule.update({
        where: { id },
        data: { penaltyAmount: money(fee), penaltyAssessedAt: now, amountDue: money(amountDue), remainingBalance: money(amountDue.minus(d(row.amountPaid))) },
      });
      if (fee.lte(0)) return false;

      await tx.notification.createMany({
        skipDuplicates: true,
        data: [{
          borrowerId: row.loan.borrowerId, type: NotificationType.PENALTY_ASSESSED, idempotencyKey: `penalty:${id}`,
          title: 'Late fee added',
          message: `A late fee of ${money(fee)} ${row.loan.currency} was added to installment ${row.installmentNumber} of loan ${row.loan.loanNumber}.`,
        }],
      });
      await writeAudit(tx, { actorType: ActorType.SYSTEM, action: 'LATE_FEE_ASSESSED', entityType: 'RepaymentSchedule', entityId: id, after: { fee: money(fee) } });
      return true;
    });
  }

  /** 3) A loan with an installment overdue for too long is flagged DEFAULTED (off when LOAN_DEFAULT_AFTER_DAYS=0). */
  private async flagDefaults(today: Date): Promise<number> {
    const afterDays = Number(this.config.get<string>('LOAN_DEFAULT_AFTER_DAYS') ?? 30);
    const cutoff = defaultCutoff(today, afterDays);
    if (!cutoff) return 0;

    const loans = await this.prisma.loan.findMany({
      where: { status: LoanStatus.DISBURSED, deletedAt: null, repayments: { some: { status: InstallmentStatus.OVERDUE, dueDate: { lte: cutoff } } } },
      select: { id: true }, take: 500,
    });

    let total = 0;
    for (const { id } of loans) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await lockLoan(tx, id);
          await transitionLoan(tx, {
            loanId: id, from: [LoanStatus.DISBURSED], to: LoanStatus.DEFAULTED, actor: { type: ActorType.SYSTEM },
            reason: `Automatically flagged: an installment is ${afterDays}+ days overdue`,
          });
          await writeAudit(tx, { actorType: ActorType.SYSTEM, action: 'LOAN_DEFAULTED', entityType: 'Loan', entityId: id });
        });
        total++;
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error; // someone changed it first: fine, skip
      }
    }
    return total;
  }
}
