import {
  BadGatewayException, BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { ActorType, LoanStatus, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { d, money, UNPAID_INSTALLMENT } from '../loans/loan-helpers.js';
import { asObject, newReference, RepaymentsService } from '../loans/repayments.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InitiatePaymentDto } from './dto/initiate-payment.dto.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

const LIVE: LoanStatus[] = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];
const MINUTE = 60_000;

@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repayments: RepaymentsService,
    private readonly config: ConfigService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  // ==========================================================
  // Borrower starts a payment
  // ==========================================================

  async initiate(borrowerId: string, loanId: string, dto: InitiatePaymentDto, ip?: string) {
    const loan = await this.prisma.loan.findFirst({
      where: { id: loanId, borrowerId, deletedAt: null },
      select: { id: true, status: true, loanNumber: true, currency: true, borrower: { select: { phone: true } } },
    });
    if (!loan) throw new NotFoundException('Loan not found');
    if (!LIVE.includes(loan.status)) throw new ConflictException('This loan has no balance to pay right now');

    // Namespaced per borrower so one person's key can never collide with another's.
    const key = `borrower:${borrowerId}:${dto.idempotencyKey}`;
    const replay = await this.prisma.transaction.findUnique({ where: { idempotencyKey: key }, select: this.viewSelect });
    if (replay) return this.view(replay, loanId);

    const outstanding = await this.outstanding(loanId);
    const amount = d(dto.amount);
    if (amount.gt(outstanding)) {
      throw new BadRequestException(`You owe ${money(outstanding)} ${loan.currency}. Enter that amount or less.`);
    }

    const waiting = await this.prisma.transaction.count({
      where: { loanId, type: TransactionType.REPAYMENT, status: TransactionStatus.PENDING, createdAt: { gt: new Date(Date.now() - 15 * MINUTE) } },
    });
    if (waiting >= 2) throw new ConflictException('You already have payments waiting for approval. Finish those first.');

    const phone = dto.phone ?? loan.borrower.phone;
    const reference = newReference();

    let created;
    try {
      created = await this.prisma.transaction.create({
        data: {
          loanId, type: TransactionType.REPAYMENT, status: TransactionStatus.PENDING, amount: money(amount), reference,
          idempotencyKey: key, initiatedByType: ActorType.BORROWER, metadata: { phone, provider: this.provider.name },
        },
        select: this.viewSelect,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const again = await this.prisma.transaction.findUnique({ where: { idempotencyKey: key }, select: this.viewSelect });
        if (again) return this.view(again, loanId);
      }
      throw error;
    }

    try {
      const charge = await this.provider.charge({ reference, amount: money(amount), currency: loan.currency, phone, description: `Loan ${loan.loanNumber}` });
      await this.prisma.transaction.update({ where: { id: created.id }, data: { providerRef: charge.providerRef } });
      await writeAudit(this.prisma, { actorType: ActorType.BORROWER, actorId: borrowerId, action: 'PAYMENT_INITIATED', entityType: 'Transaction', entityId: created.id, after: { amount: money(amount), reference }, ipAddress: ip });
      return { ...this.view(created, loanId), instructions: charge.instructions, checkoutUrl: charge.checkoutUrl ?? null };
    } catch (error) {
      await this.markFailed(created.id, asObject({ phone }), 'Could not reach the payment provider');
      this.log.error(`Charge failed for ${reference}`, error instanceof Error ? error.stack : String(error));
      throw new BadGatewayException('The payment could not be started. Nothing was charged. Please try again.');
    }
  }

  /** Polled by the app. If the payment is still waiting, it asks the provider on the spot. */
  async status(borrowerId: string, loanId: string, transactionId: string) {
    const t = await this.prisma.transaction.findFirst({
      where: { id: transactionId, loanId, type: TransactionType.REPAYMENT, loan: { borrowerId, deletedAt: null } },
      select: this.viewSelect,
    });
    if (!t) throw new NotFoundException('Payment not found');

    if (t.status === TransactionStatus.PENDING && Date.now() - t.createdAt.getTime() >= 2000) {
      await this.settle(t.id).catch((e) => this.log.warn(`Settle check failed: ${e instanceof Error ? e.message : e}`));
      const fresh = await this.prisma.transaction.findUnique({ where: { id: t.id }, select: this.viewSelect });
      if (fresh) return this.view(fresh, loanId);
    }
    return this.view(t, loanId);
  }

  // ==========================================================
  // Settling: the only place a provider payment becomes real money on the schedule
  // ==========================================================

  async settleByReference(reference: string) {
    const t = await this.prisma.transaction.findUnique({ where: { reference }, select: { id: true } });
    if (!t) {
      this.log.warn(`Webhook for unknown reference ${reference}`);
      return;
    }
    await this.settle(t.id);
  }

  async settle(transactionId: string): Promise<TransactionStatus> {
    const t = await this.prisma.transaction.findUnique({
      where: { id: transactionId },
      select: { id: true, loanId: true, type: true, status: true, amount: true, reference: true, providerRef: true, metadata: true, createdAt: true, loan: { select: { borrowerId: true } } },
    });
    if (!t || t.type !== TransactionType.REPAYMENT) throw new NotFoundException('Payment not found');
    if (t.status !== TransactionStatus.PENDING) return t.status;

    const meta = asObject(t.metadata);
    if (meta.needsReview) return t.status; // waiting for a human

    // Ask the provider. A webhook is only a nudge; the outcome and amount come from here.
    const result = await this.provider.verify({ reference: t.reference, providerRef: t.providerRef, amount: money(d(t.amount)), createdAt: t.createdAt, metadata: meta });
    if (result.status === 'PENDING') return TransactionStatus.PENDING;

    if (result.status === 'FAILED') {
      await this.markFailed(t.id, meta, result.reason ?? 'Declined by the provider');
      return TransactionStatus.FAILED;
    }

    if (!d(result.amount).equals(d(t.amount))) {
      // Money moved, but not the amount we asked for. Don't guess: park it for a person.
      await this.prisma.transaction.updateMany({
        where: { id: t.id, status: TransactionStatus.PENDING },
        data: { metadata: { ...meta, needsReview: true, reviewReason: `Provider reports ${result.amount}, expected ${money(d(t.amount))}` } as Prisma.InputJsonObject },
      });
      await writeAudit(this.prisma, { actorType: ActorType.SYSTEM, action: 'PAYMENT_AMOUNT_MISMATCH', entityType: 'Transaction', entityId: t.id, after: { expected: money(d(t.amount)), reported: result.amount } });
      return TransactionStatus.PENDING;
    }

    try {
      await this.prisma.$transaction((tx) =>
        this.repayments.apply(tx, { loanId: t.loanId, amount: d(t.amount), strict: false, actor: { type: ActorType.BORROWER, id: t.loan.borrowerId }, txn: { existingId: t.id } }),
      );
      return TransactionStatus.SUCCESS;
    } catch (error) {
      if (error instanceof ConflictException) {
        // The webhook and the poll settled it at the same moment. The other one won.
        return (await this.prisma.transaction.findUnique({ where: { id: t.id }, select: { status: true } }))?.status ?? TransactionStatus.SUCCESS;
      }
      throw error;
    }
  }

  /** Safety net for lost webhooks: every 5 minutes, re-check payments that are still waiting. */
  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async reconcile() {
    if (this.config.get<string>('SCHEDULER_ENABLED') === 'false') return;
    const now = Date.now();
    const waiting = await this.prisma.transaction.findMany({
      where: { type: TransactionType.REPAYMENT, status: TransactionStatus.PENDING, createdAt: { lt: new Date(now - 2 * MINUTE) } },
      select: { id: true, createdAt: true, metadata: true }, orderBy: { createdAt: 'asc' }, take: 100,
    });

    for (const t of waiting) {
      try {
        const status = await this.settle(t.id);
        // Still unconfirmed after a day: stop waiting.
        if (status === TransactionStatus.PENDING && now - t.createdAt.getTime() > 24 * 60 * MINUTE && !asObject(t.metadata).needsReview) {
          await this.markFailed(t.id, asObject(t.metadata), 'Expired: the provider never confirmed this payment');
        }
      } catch (error) {
        this.log.error(`Reconcile failed for ${t.id}`, error instanceof Error ? error.stack : String(error));
      }
    }
  }

  // ==========================================================
  // helpers
  // ==========================================================

  private async markFailed(id: string, meta: Record<string, Prisma.JsonValue>, reason: string) {
    const r = await this.prisma.transaction.updateMany({
      where: { id, status: TransactionStatus.PENDING },
      data: { status: TransactionStatus.FAILED, processedAt: new Date(), metadata: { ...meta, failureReason: reason } as Prisma.InputJsonObject },
    });
    if (r.count > 0) await writeAudit(this.prisma, { actorType: ActorType.SYSTEM, action: 'PAYMENT_FAILED', entityType: 'Transaction', entityId: id, after: { reason } });
  }

  private async outstanding(loanId: string): Promise<Decimal> {
    const rows = await this.prisma.repaymentSchedule.findMany({
      where: { loanId, status: { in: [...UNPAID_INSTALLMENT] } },
      select: { amountDue: true, amountPaid: true },
    });
    return rows.reduce((s, r) => s.plus(d(r.amountDue)).minus(d(r.amountPaid)), new Decimal(0));
  }

  private readonly viewSelect = { id: true, loanId: true, reference: true, amount: true, status: true, createdAt: true, processedAt: true, metadata: true } as const;

  /** What the borrower may see. Never the raw metadata (phone numbers, review notes). */
  private view(t: { id: string; reference: string; amount: Prisma.Decimal; status: TransactionStatus; createdAt: Date; processedAt: Date | null; metadata: Prisma.JsonValue | null }, loanId: string) {
    const failure = asObject(t.metadata).failureReason;
    return {
      id: t.id, loanId, reference: t.reference, amount: money(d(t.amount)), status: t.status,
      createdAt: t.createdAt, processedAt: t.processedAt,
      failureReason: t.status === TransactionStatus.FAILED && typeof failure === 'string' ? failure : null,
    };
  }
}
