import { randomBytes } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ActorType, Prisma } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { sha256 } from '../common/crypto.js';
import { ttlToMs } from '../common/ttl.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginBorrowerDto } from './dto/login-borrower.dto.js';
import { RegisterBorrowerDto } from './dto/register-borrower.dto.js';
import type { RequestMeta } from './staff-auth.service.js';

const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

interface TokenSubject {
  id: string;
  name: string;
  phone: string;
  kycStatus: string;
}

@Injectable()
export class BorrowerAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterBorrowerDto, meta: RequestMeta) {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      const borrower = await this.prisma.$transaction(async (tx) => {
        const created = await tx.borrower.create({
          data: {
            name: dto.name,
            address: dto.address,
            occupation: dto.occupation,
            phone: dto.phone,
            email: dto.email,
            passwordHash,
            // kycStatus defaults to PENDING. TODO: send an OTP and set phoneVerifiedAt
            // once an SMS provider is chosen; loans should require a verified phone.
          },
          select: { id: true, name: true, phone: true, kycStatus: true },
        });

        await writeAudit(tx, {
          actorType: ActorType.BORROWER,
          actorId: created.id,
          action: 'BORROWER_REGISTERED',
          entityType: 'Borrower',
          entityId: created.id,
          ipAddress: meta.ip,
        });
        return created;
      });

      return this.issueTokens(borrower, meta);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this phone number or email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginBorrowerDto, meta: RequestMeta) {
    const borrower = await this.prisma.borrower.findFirst({
      where: { phone: dto.phone, deletedAt: null },
    });

    const ok = await bcrypt.compare(dto.password, borrower?.passwordHash ?? DUMMY_HASH);
    if (!borrower || !ok) throw new UnauthorizedException('Invalid phone number or password');

    await writeAudit(this.prisma, {
      actorType: ActorType.BORROWER,
      actorId: borrower.id,
      action: 'BORROWER_LOGIN',
      entityType: 'Borrower',
      entityId: borrower.id,
      ipAddress: meta.ip,
    });

    return this.issueTokens(borrower, meta);
  }

  /** Rotating refresh: each token works once. Reuse of a spent token ends all sessions. */
  async refresh(rawToken: string, meta: RequestMeta) {
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { borrower: true },
    });

    if (!record?.borrower || !record.borrowerId) throw new UnauthorizedException('Session expired');
    if (record.expiresAt < new Date() || record.borrower.deletedAt !== null) {
      throw new UnauthorizedException('Session expired');
    }

    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) {
      await this.prisma.refreshToken.updateMany({
        where: { borrowerId: record.borrowerId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session expired');
    }

    return this.issueTokens(record.borrower, meta);
  }

  async logout(rawToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  private async issueTokens(borrower: TokenSubject, meta: RequestMeta) {
    const accessToken = await this.jwt.signAsync(
      { sub: borrower.id, typ: 'borrower' },
      {
        secret: this.config.getOrThrow<string>('JWT_BORROWER_SECRET'),
        expiresIn: this.config.getOrThrow<string>('JWT_ACCESS_TTL') as JwtSignOptions['expiresIn'],
        algorithm: 'HS256',
      },
    );

    const refreshToken = randomBytes(48).toString('base64url');
    const ttl = ttlToMs(this.config.getOrThrow<string>('JWT_REFRESH_TTL'));

    await this.prisma.refreshToken.create({
      data: {
        borrowerId: borrower.id,
        tokenHash: sha256(refreshToken),
        userAgent: meta.userAgent,
        ipAddress: meta.ip,
        expiresAt: new Date(Date.now() + ttl),
      },
    });

    return {
      accessToken,
      refreshToken,
      borrower: { id: borrower.id, name: borrower.name, phone: borrower.phone, kycStatus: borrower.kycStatus },
    };
  }
}
