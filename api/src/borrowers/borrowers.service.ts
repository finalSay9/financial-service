import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { ActorType, Prisma } from '../generated/prisma/client.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { writeAudit } from '../common/audit.js';
import { pageResult, resolvePaging } from '../common/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListBorrowersQueryDto } from './dto/list-borrowers-query.dto.js';
import { UpdateBorrowerProfileDto } from './dto/update-borrower-profile.dto.js';

const BCRYPT_ROUNDS = 12;

// passwordHash is never selected.
const BORROWER_SAFE_SELECT = {
  id: true,
  name: true,
  phone: true,
  phoneVerifiedAt: true,
  email: true,
  address: true,
  occupation: true,
  kycStatus: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BorrowerSelect;

@Injectable()
export class BorrowersService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================================
  // Borrower: own profile
  // ==========================================================

  async getMe(id: string) {
    const borrower = await this.prisma.borrower.findFirst({
      where: { id, deletedAt: null },
      select: BORROWER_SAFE_SELECT,
    });
    if (!borrower) throw new NotFoundException('Borrower not found');
    return borrower;
  }

  async updateMe(id: string, dto: UpdateBorrowerProfileDto, ipAddress?: string) {
    const before = await this.getMe(id);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.borrower.update({
          where: { id },
          data: { name: dto.name, address: dto.address, occupation: dto.occupation, email: dto.email },
          select: BORROWER_SAFE_SELECT,
        });
        await writeAudit(tx, {
          actorType: ActorType.BORROWER, actorId: id, action: 'BORROWER_PROFILE_UPDATED',
          entityType: 'Borrower', entityId: id, before, after: updated, ipAddress,
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That email is already used by another account');
      }
      throw error;
    }
  }

  async changePassword(id: string, dto: ChangePasswordDto, ipAddress?: string) {
    const borrower = await this.prisma.borrower.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, passwordHash: true },
    });
    if (!borrower) throw new UnauthorizedException();

    if (!(await bcrypt.compare(dto.currentPassword, borrower.passwordHash))) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from the current password');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction(async (tx) => {
      await tx.borrower.update({ where: { id }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { borrowerId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await writeAudit(tx, {
        actorType: ActorType.BORROWER, actorId: id, action: 'BORROWER_PASSWORD_CHANGED',
        entityType: 'Borrower', entityId: id, ipAddress,
      });
    });
    return { success: true };
  }

  // ==========================================================
  // Borrower: notifications
  // ==========================================================

  async notifications(borrowerId: string) {
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { borrowerId }, orderBy: { createdAt: 'desc' }, take: 20,
        select: { id: true, type: true, title: true, message: true, data: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where: { borrowerId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async markAllRead(borrowerId: string) {
    const r = await this.prisma.notification.updateMany({ where: { borrowerId, readAt: null }, data: { readAt: new Date() } });
    return { updated: r.count };
  }

  // ==========================================================
  // Staff: read borrowers
  // ==========================================================

  async list(q: ListBorrowersQueryDto) {
    const { page, limit, skip } = resolvePaging(q);

    const where: Prisma.BorrowerWhereInput = {
      deletedAt: null,
      ...(q.kycStatus && { kycStatus: q.kycStatus }),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { phone: { contains: q.search } },
          { email: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.borrower.findMany({
        where, select: { ...BORROWER_SAFE_SELECT, _count: { select: { loans: true } } }, orderBy: { createdAt: 'desc' }, skip, take: limit,
      }),
      this.prisma.borrower.count({ where }),
    ]);
    return pageResult(items, total, page, limit);
  }

  async findOneForStaff(id: string) {
    const borrower = await this.prisma.borrower.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...BORROWER_SAFE_SELECT,
        _count: { select: { loans: true } },
        kycVerifications: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, status: true, method: true, documentType: true, createdAt: true, verifiedAt: true, failureReason: true },
        },
      },
    });
    if (!borrower) throw new NotFoundException('Borrower not found');
    return borrower;
  }
}
