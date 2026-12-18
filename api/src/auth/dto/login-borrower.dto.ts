import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { E164_REGEX, NormalizePhone } from '../../common/validation.helpers.js';

export class LoginBorrowerDto {
  @ApiProperty({ example: '+265991234567' })
  @NormalizePhone()
  @IsString()
  @Matches(E164_REGEX, { message: 'Phone must be in E.164 format, e.g. +265991234567' })
  phone!: string;

  @ApiProperty({ example: 'Secret@123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  password!: string;
}
