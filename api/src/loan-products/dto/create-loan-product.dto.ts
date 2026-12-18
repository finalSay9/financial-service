import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsInt,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  Matches,
  IsNumber,
} from 'class-validator';
import {
  FeeType,
  InterestType,
  LateFeeType,
  RepaymentFrequency,
  TermUnit,
} from '../../generated/prisma/index.js';

export class CreateLoanProductDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/, {
  message:
      'currency must be a 3-letter uppercase ISO 4217 code (e.g. MWK, USD)',
  })
  currency: string;

  @Type(() => Number)
  @IsNumber({maxDecimalPlaces: 2})
  @Min(0.01)
  maxAmount: number

  @Type(() => Number)
  @IsNumber({maxDecimalPlaces: 2})
  @Min(0)
  @Max(999.99)
  interestRate: number;

  @IsEnum(InterestType)
  intrestType: InterestType;

  // Term configuration
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minTermValue: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxTermValue: number;

  @IsEnum(TermUnit)
  termUnit: TermUnit;

  // Repayment frequency
  @IsEnum(RepaymentFrequency)
  repaymentFrequency: RepaymentFrequency;

  // Processing fee (optional in DTO since Prisma has defaults)
  @IsOptional()
  @IsEnum(FeeType)
  processingFeeType?: FeeType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  processingFeeAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  processingFeeRate?: number;

  // Late fee (optional in DTO since Prisma has defaults)
  @IsOptional()
  @IsEnum(LateFeeType)
  lateFeeType?: LateFeeType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  lateFeeAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  lateFeeRate?: number;

  // Grace period
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  gracePeriodDays?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

}
