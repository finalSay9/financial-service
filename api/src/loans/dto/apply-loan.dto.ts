import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/validation.helpers.js';
import { QuoteLoanDto } from './quote-loan.dto.js';

export class ApplyLoanDto extends QuoteLoanDto {
  @ApiProperty({ example: 'Stock for my shop' })
  @Trim() @IsString() @IsNotEmpty() @MinLength(3) @MaxLength(200)
  purpose!: string;

  @ApiPropertyOptional()
  @IsOptional() @Trim() @IsString() @MaxLength(500)
  notes?: string;
}
