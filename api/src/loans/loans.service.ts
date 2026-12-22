import { randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ActorType, KycStatus, LoanStatus, Prisma } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { pageResult, resolvePaging } from '../common/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ApplyLoanDto } from './dto/apply-loan.dto.js';
import { ListMyLoansQueryDto } from './dto/list-loans-query.dto.js';
import { QuoteLoanDto } from './dto/quote-loan.dto.js';
import { quoteLoan } from './loan-calculator.js';
import {
  d, LOAN_DETAIL_SELECT, LOAN_LIST_SELECT, money, OPEN_STATUSES, quoteView, summarizeSchedule, termsFromLoan, todayUtc, transitionLoan,
} from './loan-helpers.js';

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
const newLoanNumber = () =>
  `LN-${new Date().getUTCFullYear()}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  /** Price a request without saving anything (powers the calculator on the apply screen). */
  async quote(dto: QuoteLoanDto) {
    const { product, amount, quote } = await this.price(dto);
    return {
      product: { id: product.id, name: product.name },
      currency: product.currency, amount: money(amount), termValue: dto.termValue, termUnit: product.termUnit,
      repaymentFrequency: product.repaymentFrequency, interestRate: product.interestRate.toString(),
      interestType: product.interestType, ...quoteView(quote),
    };
  }

  async apply(borrowerId: string, dto: ApplyLoanDto, ip?: string) {
    const borrower = await this.prisma.borrower.findFirst({ where: { id: borrowerId, deletedAt: null }, select: { kycStatus: true } });
    if (!borrower) throw new NotFoundException('Borrower not found');
    if (borrower.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException({ code: 'KYC_REQUIRED', message: 'Verify your identity before applying for a loan' });
    }

    const open = await this.prisma.loan.count({ where: { borrowerId, deletedAt: null, status: { in: OPEN_STATUSES } } });
    if (open > 0) throw new ConflictException('You already have an active loan or application. Finish or cancel it first.');

    const { product, amount, quote } = await this.price(dto);

    // The loan number is random, so a collision is possible but rare: retry a few times.
    for (let attempt = 1; ; attempt++) {
      try {
        const loan = await this.prisma.$transaction(async (tx) => {
          const created = await tx.loan.create({
            data: {
              loanNumber: newLoanNumber(), borrowerId, productId: product.id,
              amount: money(amount), currency: product.currency, purpose: dto.purpose, notes: dto.notes,
              // Snapshot: later edits to the product must never change this loan.
              interestRate: product.interestRate, interestType: product.interestType,
              termValue: dto.termValue, termUnit: product.termUnit, numberOfInstallments: quote.numberOfInstallments,
              repaymentFrequency: product.repaymentFrequency,
              processingFeeType: product.processingFeeType, processingFeeAmount: product.processingFeeAmount, processingFeeRate: product.processingFeeRate,
              lateFeeType: product.lateFeeType, lateFeeAmount: product.lateFeeAmount, lateFeeRate: product.lateFeeRate,
              gracePeriodDays: product.gracePeriodDays,
              totalInterest: money(quote.totalInterest), totalFees: money(quote.totalFees), totalPayable: money(quote.totalPayable),
            },
            select: LOAN_LIST_SELECT,
          });
          await tx.loanStatusHistory.create({ data: { loanId: created.id, fromStatus: null, toStatus: LoanStatus.PENDING, actorType: ActorType.BORROWER } });
          await writeAudit(tx, { actorType: ActorType.BORROWER, actorId: borrowerId, action: 'LOAN_APPLIED', entityType: 'Loan', entityId: created.id, after: { loanNumber: created.loanNumber, amount: created.amount }, ipAddress: ip });
          return created;
        });
        return { ...loan, schedulePreview: quoteView(quote).installments };
      } catch (error) {
        const collision = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!collision || attempt >= 5) throw error;
      }
    }
  }

  async listMine(borrowerId: string, q: ListMyLoansQueryDto) {
    const { page, limit, skip } = resolvePaging(q);
    const where: Prisma.LoanWhereInput = { borrowerId, deletedAt: null, ...(q.status && { status: q.status }) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.loan.findMany({ where, select: LOAN_LIST_SELECT, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      this.prisma.loan.count({ where }),
    ]);
    return pageResult(items, total, page, limit);
  }

  /** Scoped by borrowerId in the query itself: someone else's loan looks exactly like a missing one. */
  async getMine(borrowerId: string, id: string) {
    const loan = await this.prisma.loan.findFirst({
      where: { id, borrowerId, deletedAt: null },
      select: LOAN_DETAIL_SELECT,
    });
    if (!loan) throw new NotFoundException('Loan not found');

    const preview = loan.repayments.length === 0
      ? quoteView(quoteLoan(termsFromLoan(loan), todayUtc())).installments
      : null;

    return {
      ...loan,
      // Internal notes stay internal: borrowers only see the reason for a rejection.
      statusHistory: loan.statusHistory.map((h) => ({ toStatus: h.toStatus, createdAt: h.createdAt, reason: h.toStatus === LoanStatus.REJECTED ? h.reason : null })),
      summary: summarizeSchedule(loan.repayments),
      schedulePreview: preview,
    };
  }

  /** Money that actually moved (confirmed payments and the payout). Scoped to the borrower in the query. */
  async listMyTransactions(borrowerId: string, id: string) {
    const loan = await this.prisma.loan.findFirst({ where: { id, borrowerId, deletedAt: null }, select: { id: true } });
    if (!loan) throw new NotFoundException('Loan not found');
    return this.prisma.transaction.findMany({
      where: { loanId: id, status: 'SUCCESS' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, type: true, amount: true, reference: true, createdAt: true },
    });
  }

  async cancel(borrowerId: string, id: string, ip?: string) {
    const loan = await this.prisma.loan.findFirst({ where: { id, borrowerId, deletedAt: null }, select: { id: true } });
    if (!loan) throw new NotFoundException('Loan not found');

    await this.prisma.$transaction(async (tx) => {
      const from = await transitionLoan(tx, {
        loanId: id, from: [LoanStatus.PENDING, LoanStatus.UNDER_REVIEW, LoanStatus.APPROVED],
        to: LoanStatus.CANCELLED, actor: { type: ActorType.BORROWER }, reason: 'Cancelled by borrower',
      });
      await writeAudit(tx, { actorType: ActorType.BORROWER, actorId: borrowerId, action: 'LOAN_CANCELLED', entityType: 'Loan', entityId: id, before: { status: from }, after: { status: LoanStatus.CANCELLED }, ipAddress: ip });
    });
    return { id, status: LoanStatus.CANCELLED };
  }

  private async price(dto: QuoteLoanDto) {
    const product = await this.prisma.loanProduct.findFirst({ where: { id: dto.productId, isActive: true } });
    if (!product) throw new NotFoundException('Loan product not found');

    const amount = d(dto.amount);
    if (amount.lt(d(product.minAmount)) || amount.gt(d(product.maxAmount))) {
      throw new BadRequestException(`Amount must be between ${money(d(product.minAmount))} and ${money(d(product.maxAmount))} ${product.currency}`);
    }
    if (dto.termValue < product.minTermValue || dto.termValue > product.maxTermValue) {
      throw new BadRequestException(`Term must be between ${product.minTermValue} and ${product.maxTermValue} ${product.termUnit.toLowerCase()}`);
    }

    const quote = quoteLoan(
      {
        principal: amount, interestRate: d(product.interestRate), interestType: product.interestType,
        termValue: dto.termValue, termUnit: product.termUnit, repaymentFrequency: product.repaymentFrequency,
        processingFeeType: product.processingFeeType, processingFeeAmount: d(product.processingFeeAmount), processingFeeRate: d(product.processingFeeRate),
      },
      todayUtc(),
    );
    return { product, amount, quote };
  }
}

