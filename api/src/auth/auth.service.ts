import { createHash, randomBytes } from 'crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ActorType } from '../generated/prisma/index.js'
import { ttlToMs } from '../common/ttl.js'
import { PrismaService } from '../prisma/prisma.service.js'
import { LoginStaffDto } from '../auth/dto/login-staff.dto.js'
import * as bcrypt from 'bcrypt'


const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), 12);

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

interface TokenSubject {
  id: string;
  name: string;
  email: string;
  role: string;
  mustChangePassword: boolean;
}
@Injectable()
export class AuthService {

      constructor(
        private readonly prisma: PrismaService,
        private readonly jwt: JwtService,
        private readonly config: ConfigService,){}

    
    async login(dto: LoginStaffDto, meta: RequestMeta) {
        const staff = await this.prisma.staff.findFirst({
          where: { email: dto.email, deletedAt: null },
        });
    
        const passwordOk = await bcrypt.compare(dto.password, staff?.passwordHash ?? DUMMY_HASH);
    
        // One message for every failure: unknown email, wrong password, deactivated.
        if (!staff || !passwordOk || !staff.isActive) {
          throw new UnauthorizedException('Invalid email or password');
        }
    
        await this.prisma.$transaction([
          this.prisma.staff.update({ where: { id: staff.id }, data: { lastLoginAt: new Date() } }),
          this.prisma.auditLog.create({
            data: {
              actorType: ActorType.STAFF,
              actorId: staff.id,
              action: 'STAFF_LOGIN',
              entityType: 'Staff',
              entityId: staff.id,
              ipAddress: meta.ip,
            },
          }),
        ]);
    
        return this.issueTokens(staff, meta);
      }
    
      /** Rotates the refresh token: the old one is single-use. */
      async refresh(rawToken: string, meta: RequestMeta) {
        const record = await this.prisma.refreshToken.findUnique({
          where: { tokenHash: sha256(rawToken) },
          include: { staff: true },
        });
    
        if (!record?.staff || !record.staffId) throw new UnauthorizedException('Session expired');
    
        const staff = record.staff;
        const unusable =
          record.expiresAt < new Date() || !staff.isActive || staff.deletedAt !== null;
        if (unusable) throw new UnauthorizedException('Session expired');
    
        // Atomic claim: only one request can revoke an un-revoked token.
        const claimed = await this.prisma.refreshToken.updateMany({
          where: { id: record.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
    
        if (claimed.count === 0) {
          // A rotated token was presented again: assume it was stolen and end all sessions.
          await this.revokeAll(record.staffId);
          throw new UnauthorizedException('Session expired');
        }
    
        return this.issueTokens(staff, meta);
      }
    
      async logout(rawToken: string) {
        await this.prisma.refreshToken.updateMany({
          where: { tokenHash: sha256(rawToken), revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return { success: true };
      }
    
      private revokeAll(staffId: string) {
        return this.prisma.refreshToken.updateMany({
          where: { staffId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    
      private async issueTokens(staff: TokenSubject, meta: RequestMeta) {
        // The token carries identity only. Role and status are re-read from the DB
        // on every request (see StaffJwtStrategy), so a demotion applies immediately.
        const accessToken = await this.jwt.signAsync(
          { sub: staff.id, typ: 'staff' },
          {
            secret: this.config.getOrThrow<string>('JWT_STAFF_SECRET'),
            expiresIn: this.config.getOrThrow<string>('JWT_ACCESS_TTL') as JwtSignOptions['expiresIn'],
            algorithm: 'HS256',
          },
        );
    
        const refreshToken = randomBytes(48).toString('base64url');
        const ttl = ttlToMs(this.config.getOrThrow<string>('JWT_REFRESH_TTL'));
    
        await this.prisma.refreshToken.create({
          data: {
            staffId: staff.id,
            tokenHash: sha256(refreshToken), // only the hash is stored
            userAgent: meta.userAgent,
            ipAddress: meta.ip,
            expiresAt: new Date(Date.now() + ttl),
          },
        });
    
        return {
          accessToken,
          refreshToken,
          mustChangePassword: staff.mustChangePassword,
          staff: { id: staff.id, name: staff.name, email: staff.email, role: staff.role },
        };
      }

    async validateUser(phone: string, password: string): Promise<any> {
    const user = await this.prisma.borrower.findUnique({
      where: { phone: phone },
    });
    if (!user) {
      return null
    }
    //check password
    const checkPassword = await bcrypt.compare(password, user.passwordHash);
    //if wrong credentials provided
    if (!checkPassword) {
      return null;
    }
    // Strip out the password hash so it doesn't get passed around the app
    const { passwordHash, ...result } = user;

    return result;
  }
}

