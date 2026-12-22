import { SetMetadata } from '@nestjs/common';
import { StaffRole } from '../../generated/prisma/client.js';

export const ROLES_KEY = 'roles';

/** Restrict a route to the listed staff roles. */
export const Roles = (...roles: StaffRole[]) => SetMetadata(ROLES_KEY, roles);
