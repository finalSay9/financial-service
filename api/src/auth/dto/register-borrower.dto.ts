// src/auth/dto/register-borrower.dto.ts
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  E164_REGEX,
  NormalizeEmail,
  NormalizePhone,
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
  Trim,
} from '../../common/validation.helpers.js';

/**
 * Borrowers self-register with a phone number.
 * There is deliberately NO role or kycStatus field: the server decides those,
 * and the global ValidationPipe (whitelist + forbidNonWhitelisted) rejects
 * anything the client sends beyond these fields.
 */
export class RegisterBorrowerDto {
  @ApiProperty({ example: 'Peter Banda', description: 'Full name' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'Area 49, Lilongwe',
    description: 'Physical address',
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Address must be at least 5 characters' })
  @MaxLength(255)
  address!: string;

  @ApiProperty({ example: 'Software Engineer', description: 'Occupation' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  occupation!: string;

  @ApiProperty({
    example: '+265991234567',
    description: 'Phone in E.164 format (used to log in)',
  })
  @NormalizePhone()
  @IsString()
  @IsNotEmpty()
  @Matches(E164_REGEX, {
    message: 'Phone must be in E.164 format, e.g. +265991234567',
  })
  phone!: string;

  @ApiPropertyOptional({
    example: 'peter@example.com',
    description: 'Email address (optional for borrowers)',
  })
  @IsOptional()
  @NormalizeEmail()
  @IsEmail({}, { message: 'Invalid email address' })
  email?: string;

  @ApiProperty({
    example: 'Secret@123',
    description:
      '8-64 chars, must include upper, lower, number and special character',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(64, { message: 'Password must be at most 64 characters long' })
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  password!: string;
}
