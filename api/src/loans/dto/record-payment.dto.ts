import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/validation.helpers.js';

export const PAYMENT_METHODS = ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'] as const;

export class RecordPaymentDto {
  @ApiProperty({ example: 150 })
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(0.01)
  amount!: number;

  @ApiProperty({ enum: PAYMENT_METHODS })
  @IsIn(PAYMENT_METHODS)
  method!: (typeof PAYMENT_METHODS)[number];

  @ApiProperty({
    description: 'Unique per payment. Re-sending the same key returns the original payment instead of charging twice.',
    example: 'pay-7f3c9a52-1b2e',
  })
  @IsString() @Matches(/^[A-Za-z0-9._:-]{8,100}$/, { message: 'idempotencyKey must be 8-100 letters, digits or . _ : -' })
  idempotencyKey!: string;

  @ApiPropertyOptional({ description: 'Mobile-money or bank reference' })
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  providerRef?: string;
}
