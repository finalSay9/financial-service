import { PartialType, PickType } from '@nestjs/swagger';
import { RegisterBorrowerDto } from '../../auth/dto/register-borrower.dto.js';

/**
 * Only profile fields, reusing the registration rules. Phone and password are
 * excluded on purpose: a phone change needs OTP re-verification, and passwords
 * have their own endpoint.
 */
export class UpdateBorrowerProfileDto extends PartialType(
  PickType(RegisterBorrowerDto, ['name', 'address', 'occupation', 'email'] as const),
) {}
