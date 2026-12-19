import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/validation.helpers.js';

/** Internal note kept in the loan's status history. Not shown to the borrower. */
export class LoanNoteDto {
  @ApiPropertyOptional() @IsOptional() @Trim() @IsString() @MaxLength(500) note?: string;
}

export class RejectLoanDto {
  @ApiProperty({ description: 'Shown to the borrower' })
  @Trim() @IsString() @IsNotEmpty() @MaxLength(500)
  reason!: string;
}
