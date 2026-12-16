import { SetMetadata } from '@nestjs/common';

export const ALLOW_PASSWORD_CHANGE_KEY = 'allowWhilePasswordChangeRequired';

/**
 * Staff with mustChangePassword = true are blocked from every route
 * except those marked with this decorator (profile + change password).
 */
export const AllowWhilePasswordChangeRequired = () =>
  SetMetadata(ALLOW_PASSWORD_CHANGE_KEY, true);
