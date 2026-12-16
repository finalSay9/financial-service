import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { NormalizeEmail } from '../../common/validation.helpers.js';

export class LoginStaffDto {
  @ApiProperty({ example: 'grace.phiri@yourcompany.com' })
  @NormalizeEmail()
  @IsEmail({}, { message: 'Invalid email address' })
  email!: string;

  // No complexity rules on login: only the length cap, to avoid huge bcrypt inputs.
  @ApiProperty({ example: 'Secret@123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  password!: string;
}
