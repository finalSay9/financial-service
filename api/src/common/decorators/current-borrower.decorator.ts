import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { KycStatus } from '../../generated/prisma/client.js';

/** What the borrower JWT strategy attaches to request.user. */
export interface AuthenticatedBorrower {
  id: string;
  phone: string;
  kycStatus: KycStatus;
}

export const CurrentBorrower = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedBorrower =>
    ctx.switchToHttp().getRequest().user,
);
