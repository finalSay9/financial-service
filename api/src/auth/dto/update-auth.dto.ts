// src/staff/dto/update-staff.dto.ts
import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateStaffDto } from './create-staff-auth.dto.js'

/**
 * Email is the login identity, so it cannot be changed here.
 * With forbidNonWhitelisted on, sending "email" is rejected outright.
 */
export class UpdateStaffDto extends PartialType(
  OmitType(CreateStaffDto, ['email'] as const),
) {}