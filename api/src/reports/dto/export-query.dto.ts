import { IsEnum, IsOptional, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LoanStatus } from '../../generated/prisma/client.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ExportTransactionsQueryDto {
  @ApiProperty({ example: '2027-01-01' }) @Matches(DATE, { message: 'from must be YYYY-MM-DD' }) from!: string;
  @ApiProperty({ example: '2027-01-31' }) @Matches(DATE, { message: 'to must be YYYY-MM-DD' }) to!: string;
}

export class ExportLoansQueryDto {
  @ApiPropertyOptional({ enum: LoanStatus }) @IsOptional() @IsEnum(LoanStatus) status?: LoanStatus;
}
