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

}
