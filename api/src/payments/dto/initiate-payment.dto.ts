import { IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { E164_REGEX, NormalizePhone } from '../../common/validation.helpers.js';

export class InitiatePaymentDto {
  @ApiProperty({ example: 150 })
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(0.01)
  amount!: number;

  @ApiPropertyOptional({ example: '+265991234567', description: 'Mobile-money number to charge. Defaults to your registered phone.' })
  @IsOptional() @NormalizePhone() @IsString() @Matches(E164_REGEX, { message: 'Phone must be in E.164 format, e.g. +265991234567' })
  phone?: string;

  @ApiProperty({ description: 'Unique per attempt. Re-sending it returns the same payment instead of starting a second one.', example: 'pay-7f3c9a52-1b2e' })
  @IsString() @Matches(/^[A-Za-z0-9._:-]{8,100}$/, { message: 'idempotencyKey must be 8-100 letters, digits or . _ : -' })
  idempotencyKey!: string;
}
