import { Transform } from 'class-transformer';
import {
  IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeeType, InterestType, LateFeeType, RepaymentFrequency, TermUnit } from '../../generated/prisma/client.js';
import { Trim } from '../../common/validation.helpers.js';

const money = { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false } as const;

export class CreateLoanProductDto {
  @ApiProperty({ example: 'Business Starter' })
  @Trim() @IsString() @IsNotEmpty() @MinLength(2) @MaxLength(100)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional() @Trim() @IsString() @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 'USD', description: 'ISO 4217 code' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter code such as USD' })
  currency!: string;

  @ApiProperty({ example: 100 }) @IsNumber(money) @Min(1) minAmount!: number;
  @ApiProperty({ example: 5000 }) @IsNumber(money) @Min(1) maxAmount!: number;

  @ApiProperty({ example: 18, description: 'ANNUAL percentage rate' })
  @IsNumber(money) @Min(0) @Max(100)
  interestRate!: number;

  @ApiProperty({ enum: InterestType }) @IsEnum(InterestType) interestType!: InterestType;

  @ApiProperty({ example: 3 }) @IsInt() @Min(1) @Max(520) minTermValue!: number;
  @ApiProperty({ example: 12 }) @IsInt() @Min(1) @Max(520) maxTermValue!: number;
  @ApiProperty({ enum: TermUnit }) @IsEnum(TermUnit) termUnit!: TermUnit;

  @ApiProperty({ enum: RepaymentFrequency }) @IsEnum(RepaymentFrequency) repaymentFrequency!: RepaymentFrequency;

  @ApiPropertyOptional({ enum: FeeType, default: FeeType.FIXED })
  @IsOptional() @IsEnum(FeeType) processingFeeType?: FeeType;
  @ApiPropertyOptional({ default: 0, description: 'Used when type is FIXED' })
  @IsOptional() @IsNumber(money) @Min(0) processingFeeAmount?: number;
  @ApiPropertyOptional({ default: 0, description: 'Percent of principal; used when type is PERCENTAGE' })
  @IsOptional() @IsNumber(money) @Min(0) @Max(100) processingFeeRate?: number;

  @ApiPropertyOptional({ enum: LateFeeType, default: LateFeeType.FIXED })
  @IsOptional() @IsEnum(LateFeeType) lateFeeType?: LateFeeType;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsNumber(money) @Min(0) lateFeeAmount?: number;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsNumber(money) @Min(0) @Max(100) lateFeeRate?: number;

  @ApiPropertyOptional({ default: 0, description: 'Days after the due date before late fees apply' })
  @IsOptional() @IsInt() @Min(0) @Max(90) gracePeriodDays?: number;

  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}
