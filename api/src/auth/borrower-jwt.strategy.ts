import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthenticatedBorrower } from '../common/decorators/current-borrower.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class BorrowerJwtStrategy extends PassportStrategy(Strategy, 'borrower-jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // Different secret from staff tokens: neither portal's token validates in the other.
      secretOrKey: config.getOrThrow<string>('JWT_BORROWER_SECRET'),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: { sub?: string; typ?: string }): Promise<AuthenticatedBorrower> {
    if (payload.typ !== 'borrower' || !payload.sub) throw new UnauthorizedException();

    const borrower = await this.prisma.borrower.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, phone: true, kycStatus: true },
    });
    if (!borrower) throw new UnauthorizedException();
    return borrower;
  }
}
