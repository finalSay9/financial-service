import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/validation.helpers.js';
import { PAYMENT_METHODS } from './record-payment.dto.js';

export class LoanReasonDto {
  @ApiProperty() @Trim() @IsString() @IsNotEmpty() @MinLength(3) @MaxLength(300)
  reason!: string;
}

export class WaivePenaltyDto extends LoanReasonDto {
  @ApiPropertyOptional({ description: 'Leave out to waive the whole unpaid late fee' })
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(0.01)
  amount?: number;
}

export class RefundExcessDto {
  @ApiProperty({ enum: PAYMENT_METHODS, description: 'How you sent the refund' })
  @IsIn(PAYMENT_METHODS)
  method!: (typeof PAYMENT_METHODS)[number];

  @ApiPropertyOptional() @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  providerRef?: string;
}
