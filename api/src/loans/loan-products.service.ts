import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ActorType, Prisma } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateLoanProductDto } from './dto/create-loan-product.dto.js';
import { UpdateLoanProductDto } from './dto/update-loan-product.dto.js';

const dec = (n: number | undefined) => (n === undefined ? undefined : n.toFixed(2));

@Injectable()
export class LoanProductsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Borrowers only ever see active products. */
  listActive() {
    return this.prisma.loanProduct.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  list(includeInactive: boolean) {
    return this.prisma.loanProduct.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string, onlyActive = false) {
    const product = await this.prisma.loanProduct.findFirst({ where: { id, ...(onlyActive && { isActive: true }) } });
    if (!product) throw new NotFoundException('Loan product not found');
    return product;
  }

  async create(dto: CreateLoanProductDto, staffId: string, ip?: string) {
    this.assertRanges(dto.minAmount, dto.maxAmount, dto.minTermValue, dto.maxTermValue);

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.loanProduct.create({
        data: {
          name: dto.name, description: dto.description, currency: dto.currency,
          minAmount: dec(dto.minAmount)!, maxAmount: dec(dto.maxAmount)!,
          interestRate: dec(dto.interestRate)!, interestType: dto.interestType,
          minTermValue: dto.minTermValue, maxTermValue: dto.maxTermValue, termUnit: dto.termUnit,
          repaymentFrequency: dto.repaymentFrequency,
          processingFeeType: dto.processingFeeType, processingFeeAmount: dec(dto.processingFeeAmount), processingFeeRate: dec(dto.processingFeeRate),
          lateFeeType: dto.lateFeeType, lateFeeAmount: dec(dto.lateFeeAmount), lateFeeRate: dec(dto.lateFeeRate),
          gracePeriodDays: dto.gracePeriodDays, isActive: dto.isActive,
        },
      });
      await writeAudit(tx, { actorType: ActorType.STAFF, actorId: staffId, action: 'LOAN_PRODUCT_CREATED', entityType: 'LoanProduct', entityId: product.id, after: product, ipAddress: ip });
      return product;
    });
  }

  async update(id: string, dto: UpdateLoanProductDto, staffId: string, ip?: string) {
    const before = await this.findOne(id);

    // Validate the RESULT of the update, not just the fields sent.
    this.assertRanges(
      dto.minAmount ?? Number(before.minAmount), dto.maxAmount ?? Number(before.maxAmount),
      dto.minTermValue ?? before.minTermValue, dto.maxTermValue ?? before.maxTermValue,
    );

    return this.prisma.$transaction(async (tx) => {
      const data: Prisma.LoanProductUpdateInput = {
        name: dto.name, description: dto.description, currency: dto.currency,
        minAmount: dec(dto.minAmount), maxAmount: dec(dto.maxAmount),
        interestRate: dec(dto.interestRate), interestType: dto.interestType,
        minTermValue: dto.minTermValue, maxTermValue: dto.maxTermValue, termUnit: dto.termUnit,
        repaymentFrequency: dto.repaymentFrequency,
        processingFeeType: dto.processingFeeType, processingFeeAmount: dec(dto.processingFeeAmount), processingFeeRate: dec(dto.processingFeeRate),
        lateFeeType: dto.lateFeeType, lateFeeAmount: dec(dto.lateFeeAmount), lateFeeRate: dec(dto.lateFeeRate),
        gracePeriodDays: dto.gracePeriodDays, isActive: dto.isActive,
      };
      const after = await tx.loanProduct.update({ where: { id }, data });
      await writeAudit(tx, { actorType: ActorType.STAFF, actorId: staffId, action: 'LOAN_PRODUCT_UPDATED', entityType: 'LoanProduct', entityId: id, before, after, ipAddress: ip });
      return after;
    });
  }

  private assertRanges(minAmount: number, maxAmount: number, minTerm: number, maxTerm: number) {
    if (minAmount > maxAmount) throw new BadRequestException('Minimum amount cannot be greater than the maximum amount');
    if (minTerm > maxTerm) throw new BadRequestException('Minimum term cannot be longer than the maximum term');
  }
}
