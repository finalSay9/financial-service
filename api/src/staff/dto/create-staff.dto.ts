// src/staff/dto/create-staff.dto.ts
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
// Adjust this path to wherever your Prisma client is generated.
import { StaffRole } from '../../../prisma/generated/prisma/client.js';
import {
  E164_REGEX,
  NormalizeEmail,
  NormalizePhone,
  Trim,
} from '../../common/validation.helpers.js'

// SUPER_ADMIN is intentionally NOT assignable through the API.
// The first super admin comes from the seed script.
export const ASSIGNABLE_STAFF_ROLES = [
  StaffRole.LOAN_OFFICER,
  StaffRole.ACCOUNTANT,
  StaffRole.COMPLIANCE_OFFICER,
] as const;

/**
 * Used by a SUPER_ADMIN to register a staff member.
 * There is NO password field: the server generates a temporary password,
 * sets mustChangePassword = true, and delivers it to the staff member.
 */
export class CreateStaffDto {
  @ApiProperty({ example: 'Grace Phiri', description: 'Full name' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'grace.phiri@reloan.com',
    description: 'Company email address (used to log in)',
  })
  @NormalizeEmail()
  @IsEmail({}, { message: 'Invalid email address' })
  @IsNotEmpty()
  email!: string;

  @ApiPropertyOptional({
    example: '+265881234567',
    description: 'Phone in E.164 format (optional for staff)',
  })
  @IsOptional()
  @NormalizePhone()
  @IsString()
  @Matches(E164_REGEX, {
    message: 'Phone must be in E.164 format, e.g. +265881234567',
  })
  phone?: string;

  @ApiProperty({
    enum: ASSIGNABLE_STAFF_ROLES,
    example: StaffRole.LOAN_OFFICER,
    description: 'Role to assign (SUPER_ADMIN cannot be assigned here)',
  })
  @IsIn(ASSIGNABLE_STAFF_ROLES, {
    message: `Role must be one of: ${ASSIGNABLE_STAFF_ROLES.join(', ')}`,
  })
  role!: (typeof ASSIGNABLE_STAFF_ROLES)[number];
}
