import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StaffRole } from '../../generated/prisma/client.js';

/** What the staff JWT strategy attaches to request.user. */
export interface AuthenticatedStaff {
  id: string;
  email: string;
  role: StaffRole;
  mustChangePassword: boolean;
}

export const CurrentStaff = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedStaff =>
    ctx.switchToHttp().getRequest().user,
);
