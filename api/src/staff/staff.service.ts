// src/staff/staff.service.ts
import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
// Adjust these paths to your project.
import { ActorType, Prisma, StaffRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { CreateStaffDto } from './dto/create-staff.dto.js';
import { UpdateStaffDto } from './dto/update-staff.dto.js';

const BCRYPT_ROUNDS = 12;

// passwordHash is never selected, so it can't leak into a response or an audit row.
const STAFF_SAFE_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.StaffSelect;

export interface ActorContext {
  staffId: string;
  ipAddress?: string;
}

export interface ListStaffParams {
  role?: StaffRole;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // ==========================================================
  // CREATE (super admin registers a staff member)
  // ==========================================================

  async create(dto: CreateStaffDto, actor: ActorContext) {
    await this.requireSuperAdmin(actor.staffId);
    this.assertCompanyEmail(dto.email);

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

    try {
      const staff = await this.prisma.$transaction(async (tx) => {
        const created = await tx.staff.create({
          data: {
            name: dto.name,
            email: dto.email,
            phone: dto.phone,
            role: dto.role,
            passwordHash,
            mustChangePassword: true,
            createdById: actor.staffId,
          },
          select: STAFF_SAFE_SELECT,
        });

        await this.audit(tx, actor, 'STAFF_CREATED', created.id, undefined, created);
        return created;
      });

      // TODO: email the temporary password to the staff member instead of
      // returning it. It is returned here once so you can build the flow first.
      return { staff, temporaryPassword };
    } catch (error) {
      throw this.mapError(error);
    }
  }

  // ==========================================================
  // READ
  // ==========================================================

  async findAll(params: ListStaffParams = {}) {
    const page = Math.max(params.page ?? 1, 1);
    const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);

    const where: Prisma.StaffWhereInput = {
      deletedAt: null,
      ...(params.role && { role: params.role }),
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' } },
          { email: { contains: params.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.staff.findMany({
        where,
        select: STAFF_SAFE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.staff.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    return this.getActiveOrThrow(id);
  }

  // ==========================================================
  // UPDATE (name, phone, role)
  // ==========================================================

  async update(id: string, dto: UpdateStaffDto, actor: ActorContext) {
    await this.requireSuperAdmin(actor.staffId);

    const existing = await this.getActiveOrThrow(id);
    this.assertNotSuperAdmin(existing.role);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.staff.update({
          where: { id },
          data: { name: dto.name, phone: dto.phone, role: dto.role },
          select: STAFF_SAFE_SELECT,
        });

        // Tokens carry the role, so force a fresh login for the new role to apply.
        if (dto.role && dto.role !== existing.role) {
          await this.revokeAllTokens(tx, id);
        }

        await this.audit(tx, actor, 'STAFF_UPDATED', id, existing, updated);
        return updated;
      });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  // ==========================================================
  // ACTIVATE / DEACTIVATE
  // ==========================================================

  deactivate(id: string, actor: ActorContext) {
    return this.setActive(id, false, actor);
  }

  reactivate(id: string, actor: ActorContext) {
    return this.setActive(id, true, actor);
  }

  private async setActive(id: string, isActive: boolean, actor: ActorContext) {
    await this.requireSuperAdmin(actor.staffId);

    if (id === actor.staffId) {
      throw new ForbiddenException('You cannot change the status of your own account');
    }

    const existing = await this.getActiveOrThrow(id);
    this.assertNotSuperAdmin(existing.role);

    if (existing.isActive === isActive) return existing; // idempotent

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.staff.update({
        where: { id },
        data: { isActive },
        select: STAFF_SAFE_SELECT,
      });

      if (!isActive) await this.revokeAllTokens(tx, id); // cut off live sessions

      await this.audit(
        tx,
        actor,
        isActive ? 'STAFF_REACTIVATED' : 'STAFF_DEACTIVATED',
        id,
        existing,
        updated,
      );
      return updated;
    });
  }

  // ==========================================================
  // PASSWORDS
  // ==========================================================

  /** Super admin resets another staff member's password to a new temporary one. */
  async resetPassword(id: string, actor: ActorContext) {
    await this.requireSuperAdmin(actor.staffId);

    const existing = await this.getActiveOrThrow(id);
    this.assertNotSuperAdmin(existing.role);

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

    const staff = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.staff.update({
        where: { id },
        data: { passwordHash, mustChangePassword: true },
        select: STAFF_SAFE_SELECT,
      });

      await this.revokeAllTokens(tx, id);
      // Audit rows must never contain password material.
      await this.audit(tx, actor, 'STAFF_PASSWORD_RESET', id, undefined, {
        mustChangePassword: true,
      });
      return updated;
    });

    return { staff, temporaryPassword };
  }

  /** A staff member changes their own password (also clears mustChangePassword). */
  async changeOwnPassword(
    staffId: string,
    dto: ChangePasswordDto,
    ipAddress?: string,
  ) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, isActive: true, deletedAt: null },
      select: { id: true, passwordHash: true },
    });
    if (!staff) throw new UnauthorizedException();

    const matches = await bcrypt.compare(dto.currentPassword, staff.passwordHash);
    if (!matches) throw new UnauthorizedException('Current password is incorrect');

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    const actor: ActorContext = { staffId, ipAddress };

    await this.prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: staffId },
        data: { passwordHash, mustChangePassword: false },
      });

      // Signs the user out everywhere; they log in again with the new password.
      await this.revokeAllTokens(tx, staffId);
      await this.audit(tx, actor, 'STAFF_PASSWORD_CHANGED', staffId);
    });

    return { success: true };
  }

  // ==========================================================
  // HELPERS
  // ==========================================================

  /**
   * Re-check the actor's role in the database. A JWT can still say
   * SUPER_ADMIN after the account was demoted or deactivated.
   */
  private async requireSuperAdmin(actorId: string): Promise<void> {
    const actor = await this.prisma.staff.findFirst({
      where: { id: actorId, isActive: true, deletedAt: null },
      select: { role: true },
    });

    if (!actor || actor.role !== StaffRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only an active super admin can perform this action');
    }
  }

  private assertNotSuperAdmin(role: StaffRole): void {
    if (role === StaffRole.SUPER_ADMIN) {
      throw new ForbiddenException('Super admin accounts cannot be modified here');
    }
  }

  private assertCompanyEmail(email: string): void {
    const domain = this.config.get<string>('COMPANY_EMAIL_DOMAIN')?.toLowerCase();
    if (domain && !email.endsWith(`@${domain}`)) {
      throw new BadRequestException(`Staff email must be a @${domain} address`);
    }
  }

  // findUnique can't filter on deletedAt, so use findFirst.
  private async getActiveOrThrow(id: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, deletedAt: null },
      select: STAFF_SAFE_SELECT,
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    return staff;
  }

  private revokeAllTokens(tx: Prisma.TransactionClient, staffId: string) {
    return tx.refreshToken.updateMany({
      where: { staffId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Written inside the same DB transaction as the change it records. */
  private audit(
    tx: Prisma.TransactionClient,
    actor: ActorContext,
    action: string,
    entityId: string,
    before?: unknown,
    after?: unknown,
  ) {
    return tx.auditLog.create({
      data: {
        actorType: ActorType.STAFF,
        actorId: actor.staffId,
        action,
        entityType: 'Staff',
        entityId,
        beforeState: before === undefined ? undefined : this.toJson(before),
        afterState: after === undefined ? undefined : this.toJson(after),
        ipAddress: actor.ipAddress,
      },
    });
  }

  // Dates aren't valid Prisma JSON input, so round-trip through JSON.
  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }

  private mapError(error: unknown): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return new ConflictException(
        'A staff member with this email or phone number already exists',
      );
    }
    return error;
  }

  /** 14 chars, guaranteed to satisfy the password policy, cryptographically random. */
  private generateTemporaryPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%*?';
    const all = upper + lower + digits + symbols;

    const pick = (chars: string) => chars[randomInt(chars.length)];

    const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
    while (chars.length < 14) chars.push(pick(all));

    // Fisher-Yates shuffle so the guaranteed characters aren't always first.
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }
}
