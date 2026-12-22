import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ActorType, KycMethod, KycStatus, NotificationType, Prisma,
} from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { decrypt, encrypt, hmacSha256 } from '../common/crypto.js';
import { pageResult, resolvePaging } from '../common/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListKycQueryDto } from './dto/list-kyc-query.dto.js';
import { ReviewKycDto } from './dto/review-kyc.dto.js';
import { SubmitKycDto } from './dto/submit-kyc.dto.js';

const OPEN: KycStatus[] = [KycStatus.PENDING, KycStatus.NEEDS_REVIEW];
const normalizeDocument = (v: string) => v.replace(/[\s-]/g, '').toUpperCase();

@Injectable()
export class KycService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private get encKey() { return this.config.getOrThrow<string>('KYC_ENCRYPTION_KEY'); }
  private get hashSecret() { return this.config.getOrThrow<string>('KYC_HASH_SECRET'); }

  // ==========================================================
  // Borrower
  // ==========================================================

  async submit(borrowerId: string, dto: SubmitKycDto, ipAddress?: string) {
    const borrower = await this.prisma.borrower.findFirst({
      where: { id: borrowerId, deletedAt: null },
      select: { kycStatus: true },
    });
    if (!borrower) throw new NotFoundException('Borrower not found');
    if (borrower.kycStatus === KycStatus.VERIFIED) throw new ConflictException('Your identity is already verified');

    const inProgress = await this.prisma.kycVerification.findFirst({
      where: { borrowerId, status: { in: OPEN } },
      select: { id: true },
    });
    if (inProgress) throw new ConflictException('You already have a verification in progress');

    const normalized = normalizeDocument(dto.documentNumber);
    const documentNumberHash = hmacSha256(normalized, this.hashSecret);

    // Same ID already used by someone else? Don't reject (could be an honest typo):
    // route it to a human. The borrower isn't told why.
    const duplicate = await this.prisma.kycVerification.findFirst({
      where: { documentNumberHash, borrowerId: { not: borrowerId }, status: { in: [KycStatus.VERIFIED, ...OPEN] } },
      select: { id: true },
    });
    const status = duplicate ? KycStatus.NEEDS_REVIEW : KycStatus.PENDING;

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.kycVerification.create({
        data: {
          borrowerId,
          method: KycMethod.SYSTEM,
          status,
          documentType: dto.documentType,
          documentNumberEnc: encrypt(normalized, this.encKey),
          documentNumberHash,
          failureReason: duplicate ? 'DUPLICATE_DOCUMENT' : undefined,
        },
        select: { id: true, status: true },
      });
      await tx.borrower.update({ where: { id: borrowerId }, data: { kycStatus: status } });
      await writeAudit(tx, {
        actorType: ActorType.BORROWER, actorId: borrowerId, action: 'KYC_SUBMITTED',
        entityType: 'KycVerification', entityId: row.id, ipAddress,
      });
      return row;
    });

    // TODO: enqueue system verification (BullMQ job -> FastAPI OCR). Until it exists,
    // compliance officers verify through the admin review endpoints.
    return created;
  }

  async myHistory(borrowerId: string) {
    const rows = await this.prisma.kycVerification.findMany({
      where: { borrowerId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, documentType: true, status: true, failureReason: true, createdAt: true, verifiedAt: true },
    });
    // Internal flags (e.g. duplicate detection) are never shown to the borrower.
    return rows.map((r) => ({ ...r, failureReason: r.status === KycStatus.REJECTED ? r.failureReason : null }));
  }

  // ==========================================================
  // Staff review
  // ==========================================================

  async listForReview(q: ListKycQueryDto) {
    const { page, limit, skip } = resolvePaging(q);
    const where: Prisma.KycVerificationWhereInput = { status: q.status ? q.status : { in: OPEN } };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.kycVerification.findMany({
        where,
        orderBy: { createdAt: 'asc' }, // oldest first: work the queue in order
        skip,
        take: limit,
        select: {
          id: true, status: true, method: true, provider: true, confidence: true, documentType: true,
          failureReason: true, createdAt: true,
          borrower: { select: { id: true, name: true, phone: true } },
        },
      }),
      this.prisma.kycVerification.count({ where }),
    ]);
    return pageResult(items, total, page, limit);
  }

  /** Decrypts the document number, so every view is written to the audit log. */
  async getForReview(id: string, staffId: string, ipAddress?: string) {
    const row = await this.prisma.kycVerification.findUnique({
      where: { id },
      select: {
        id: true, status: true, method: true, documentType: true, documentNumberEnc: true,
        confidence: true, failureReason: true, createdAt: true, reviewedAt: true,
        borrower: { select: { id: true, name: true, phone: true, address: true, occupation: true } },
      },
    });
    if (!row) throw new NotFoundException('Verification not found');

    await writeAudit(this.prisma, {
      actorType: ActorType.STAFF, actorId: staffId, action: 'KYC_DOCUMENT_VIEWED',
      entityType: 'KycVerification', entityId: id, ipAddress,
    });

    const { documentNumberEnc, ...rest } = row;
    return { ...rest, documentNumber: documentNumberEnc ? decrypt(documentNumberEnc, this.encKey) : null };
  }

  async review(id: string, dto: ReviewKycDto, staffId: string, ipAddress?: string) {
    const row = await this.prisma.kycVerification.findUnique({
      where: { id },
      select: { id: true, borrowerId: true, status: true, documentNumberHash: true },
    });
    if (!row) throw new NotFoundException('Verification not found');
    if (!OPEN.includes(row.status)) throw new ConflictException('This verification was already reviewed');

    const verified = dto.decision === 'VERIFIED';
    const decision = verified ? KycStatus.VERIFIED : KycStatus.REJECTED;

    if (verified && row.documentNumberHash) {
      const taken = await this.prisma.kycVerification.findFirst({
        where: { documentNumberHash: row.documentNumberHash, borrowerId: { not: row.borrowerId }, status: KycStatus.VERIFIED },
        select: { id: true },
      });
      if (taken) throw new ConflictException('This document is already verified for another borrower');
    }

    return this.prisma.$transaction(async (tx) => {
      // Atomic claim: two officers can't both decide the same verification.
      const claimed = await tx.kycVerification.updateMany({
        where: { id, status: { in: OPEN } },
        data: {
          status: decision,
          method: KycMethod.MANUAL,
          reviewedById: staffId,
          reviewedAt: new Date(),
          verifiedAt: verified ? new Date() : null,
          failureReason: verified ? null : dto.reason,
        },
      });
      if (claimed.count === 0) throw new ConflictException('This verification was already reviewed');

      await tx.borrower.update({ where: { id: row.borrowerId }, data: { kycStatus: decision } });

      await tx.notification.create({
        data: {
          borrowerId: row.borrowerId,
          type: verified ? NotificationType.KYC_VERIFIED : NotificationType.KYC_REJECTED,
          title: verified ? 'Identity verified' : 'Verification not approved',
          message: verified
            ? 'Your identity has been verified. You can now apply for a loan.'
            : `We could not verify your identity: ${dto.reason}`,
          data: { kycVerificationId: id },
          idempotencyKey: `kyc:${id}:${decision}`,
        },
      });

      await writeAudit(tx, {
        actorType: ActorType.STAFF, actorId: staffId, action: 'KYC_REVIEWED',
        entityType: 'KycVerification', entityId: id,
        before: { status: row.status }, after: { status: decision, reason: dto.reason ?? null }, ipAddress,
      });

      return { id, status: decision };
    });
  }
}
