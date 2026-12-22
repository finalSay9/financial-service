// src/auth/dto/change-password.dto.ts
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PASSWORD_MESSAGE, PASSWORD_REGEX } from '../../common/validation.helpers.js';

/**
 * Used when staff must replace their temporary password on first login,
 * and for any normal password change.
 * The service must also check that newPassword !== currentPassword.
 */
export class ChangePasswordDto {
  @ApiProperty({ example: 'Temp#Pass123', description: 'Current password' })
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @ApiProperty({
    example: 'NewSecret@456',
    description:
      '8-64 chars, must include upper, lower, number and special character',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(64, { message: 'Password must be at most 64 characters long' })
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  newPassword!: string;
}
