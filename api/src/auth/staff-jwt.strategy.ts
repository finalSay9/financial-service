import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { PrismaService } from  '../prisma/prisma.service.js'

@Injectable()
export class StaffJwtStrategy extends PassportStrategy(Strategy, 'staff-jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // Staff tokens use their own secret, so a borrower token can never validate here.
      secretOrKey: config.getOrThrow<string>('JWT_STAFF_SECRET'),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: { sub?: string; typ?: string }): Promise<AuthenticatedStaff> {
    if (payload.typ !== 'staff' || !payload.sub) throw new UnauthorizedException();

    // Fresh DB read: deactivation and role changes take effect immediately.
    const staff = await this.prisma.staff.findFirst({
      where: { id: payload.sub, isActive: true, deletedAt: null },
      select: { id: true, email: true, role: true, mustChangePassword: true },
    });
    if (!staff) throw new UnauthorizedException();

    return staff;
  }
}
