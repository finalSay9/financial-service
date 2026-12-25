import { ConflictException, ForbiddenException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActorType, KycStatus, LoanStatus, NotificationType, Prisma, TransactionStatus, TransactionType } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { pageResult, resolvePaging } from '../common/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListLoansQueryDto } from './dto/list-loans-query.dto.js';
import { quoteLoan } from './loan-calculator.js';
import {
  d, LOAN_LIST_SELECT, money, notifyBorrower, quoteView, SCHEDULE_SELECT, summarizeSchedule, termsFromLoan, todayUtc, transitionLoan,
} from './loan-helpers.js';

interface Staff { id: string; ip?: string }

@Injectable()
export class LoanReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async list(q: ListLoansQueryDto) {
    const { page, limit, skip } = resolvePaging(q);
    const where: Prisma.LoanWhereInput = {
      deletedAt: null,
      ...(q.status && { status: q.status }),
      ...(q.borrowerId && { borrowerId: q.borrowerId }),
      ...(q.search && {
        OR: [
          { loanNumber: { contains: q.search, mode: 'insensitive' } },
          { borrower: { name: { contains: q.search, mode: 'insensitive' } } },
          { borrower: { phone: { contains: q.search } } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.loan.findMany({
        where, orderBy: { createdAt: 'desc' }, skip, take: limit,
        select: { ...LOAN_LIST_SELECT, borrower: { select: { id: true, name: true, phone: true, avatarUrl: true } } },
      }),
      this.prisma.loan.count({ where }),
    ]);
    return pageResult(items, total, page, limit);
  }

  async findOne(id: string) {
    const loan = await this.prisma.loan.findFirst({
      where: { id, deletedAt: null },
      include: {
        borrower: { select: { id: true, name: true, phone: true, address: true, occupation: true, kycStatus: true } },
        product: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
        rejectedBy: { select: { id: true, name: true } },
        disbursedBy: { select: { id: true, name: true } },
        repayments: { orderBy: { installmentNumber: 'asc' }, select: SCHEDULE_SELECT },
        transactions: {
          orderBy: { createdAt: 'desc' }, take: 50,
          select: { id: true, type: true, status: true, amount: true, reference: true, providerRef: true, initiatedByType: true, createdAt: true, processedAt: true, metadata: true },
        },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, reason: true, actorType: true, createdAt: true, actorStaff: { select: { id: true, name: true } } } },
      },
    });
    if (!loan) throw new NotFoundException('Loan not found');

    const preview = loan.repayments.length === 0
      ? quoteView(quoteLoan(termsFromLoan(loan), todayUtc())).installments
      : null;
    return { ...loan, summary: summarizeSchedule(loan.repayments), schedulePreview: preview };
  }

  startReview(id: string, note: string | undefined, staff: Staff) {
    return this.move(id, [LoanStatus.PENDING], LoanStatus.UNDER_REVIEW, staff, 'LOAN_REVIEW_STARTED', note);
  }

  async approve(id: string, note: string | undefined, staff: Staff) {
    const loan = await this.prisma.loan.findFirst({ where: { id, deletedAt: null }, select: { borrower: { select: { kycStatus: true } } } });
    if (!loan) throw new NotFoundException('Loan not found');
    // KYC could have been revoked after the borrower applied.
    if (loan.borrower.kycStatus !== KycStatus.VERIFIED) throw new ConflictException('The borrower is no longer identity-verified');

    return this.move(id, [LoanStatus.PENDING, LoanStatus.UNDER_REVIEW], LoanStatus.APPROVED, staff, 'LOAN_APPROVED', note, {
      data: { approvedAt: new Date(), approvedById: staff.id },
      notify: (l) => ({
        type: NotificationType.LOAN_APPROVED, title: 'Loan approved',
        message: `Your loan ${l.loanNumber} for ${l.amount} ${l.currency} was approved. Funds will be released shortly.`,
      }),
    });
  }

  reject(id: string, reason: string, staff: Staff) {
    return this.move(id, [LoanStatus.PENDING, LoanStatus.UNDER_REVIEW], LoanStatus.REJECTED, staff, 'LOAN_REJECTED', reason, {
      data: { rejectedAt: new Date(), rejectedById: staff.id, rejectionReason: reason },
      notify: (l) => ({
        type: NotificationType.LOAN_REJECTED, title: 'Loan not approved',
        message: `Your application ${l.loanNumber} was not approved: ${reason}`,
      }),
    });
  }

  /** Manual default (the nightly job does the same automatically). Staff must say why. */
  markDefaulted(id: string, reason: string, staff: Staff) {
    return this.move(id, [LoanStatus.DISBURSED], LoanStatus.DEFAULTED, staff, 'LOAN_MARKED_DEFAULTED', reason);
  }

  async disburse(id: string, note: string | undefined, staff: Staff) {
    const loan = await this.prisma.loan.findFirst({ where: { id, deletedAt: null } });
    if (!loan) throw new NotFoundException('Loan not found');
    if (loan.status !== LoanStatus.APPROVED) throw new ConflictException('Only an approved loan can be disbursed');

    // Optional four-eyes rule: whoever approved it cannot also release the money.
    if (this.config.get<string>('LOAN_FOUR_EYES') === 'true' && loan.approvedById === staff.id) {
      throw new ForbiddenException('The person who approved a loan cannot also disburse it');
    }

    // Money is released from the loan's own snapshot. If the maths no longer matches
    // what the borrower was quoted, stop rather than pay out a different loan.
    const quote = quoteLoan(termsFromLoan(loan), todayUtc());
    if (quote.numberOfInstallments !== loan.numberOfInstallments || !d(loan.totalPayable).equals(quote.totalPayable)) {
      throw new InternalServerErrorException('Stored loan totals no longer match the calculation. Do not disburse; contact an administrator.');
    }
    const first = quote.installments[0];
    const last = quote.installments[quote.installments.length - 1];

    await this.prisma.$transaction(async (tx) => {
      // Claim first: a double click or a second officer fails here, before any money rows exist.
      await transitionLoan(tx, {
        loanId: id, from: [LoanStatus.APPROVED], to: LoanStatus.DISBURSED,
        actor: { type: ActorType.STAFF, staffId: staff.id }, reason: note,
        data: { disbursedAt: new Date(), disbursedById: staff.id, firstPaymentDueAt: first.dueDate, maturityDate: last.dueDate },
      });

      await tx.repaymentSchedule.createMany({
        data: quote.installments.map((i) => ({
          loanId: id, installmentNumber: i.installmentNumber, dueDate: i.dueDate,
          principalAmount: money(i.principal), interestAmount: money(i.interest), feeAmount: money(i.fee),
          baseAmountDue: money(i.total), amountDue: money(i.total), remainingBalance: money(i.total),
        })),
      });

      await tx.transaction.create({
        data: {
          loanId: id, type: TransactionType.DISBURSEMENT, status: TransactionStatus.SUCCESS,
          amount: loan.amount, principalAmount: loan.amount,
          reference: `TXN-${loan.loanNumber}-DISB`, idempotencyKey: `disburse:${id}`,
          initiatedByType: ActorType.STAFF, initiatedByStaffId: staff.id, processedAt: new Date(),
          metadata: note ? { note } : undefined,
        },
      });

      await notifyBorrower(tx, {
        borrowerId: loan.borrowerId, type: NotificationType.LOAN_DISBURSED, key: `loan:${id}:DISBURSED`,
        title: 'Loan disbursed',
        message: `Your loan ${loan.loanNumber} of ${loan.amount} ${loan.currency} has been disbursed. Your first payment is due on ${first.dueDate.toISOString().slice(0, 10)}.`,
      });
      await writeAudit(tx, { actorType: ActorType.STAFF, actorId: staff.id, action: 'LOAN_DISBURSED', entityType: 'Loan', entityId: id, after: { amount: loan.amount, installments: quote.numberOfInstallments }, ipAddress: staff.ip });
    });

    return this.findOne(id);
  }

  /** Shared shape for the simple status moves. */
  private async move(
    id: string, from: LoanStatus[], to: LoanStatus, staff: Staff, action: string, reason: string | undefined,
    extra?: {
      data?: Prisma.LoanUncheckedUpdateManyInput;
      notify?: (l: { loanNumber: string; amount: Prisma.Decimal; currency: string }) => { type: NotificationType; title: string; message: string };
    },
  ) {
    const loan = await this.prisma.loan.findFirst({ where: { id, deletedAt: null }, select: { borrowerId: true, loanNumber: true, amount: true, currency: true } });
    if (!loan) throw new NotFoundException('Loan not found');

    await this.prisma.$transaction(async (tx) => {
      const prev = await transitionLoan(tx, { loanId: id, from, to, actor: { type: ActorType.STAFF, staffId: staff.id }, reason, data: extra?.data });
      if (extra?.notify) {
        await notifyBorrower(tx, { borrowerId: loan.borrowerId, key: `loan:${id}:${to}`, ...extra.notify(loan) });
      }
      await writeAudit(tx, { actorType: ActorType.STAFF, actorId: staff.id, action, entityType: 'Loan', entityId: id, before: { status: prev }, after: { status: to }, ipAddress: staff.ip });
    });
    return { id, status: to };
  }
}
