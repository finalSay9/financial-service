import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { LoanStatus } from '../../generated/prisma/client.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class ListMyLoansQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: LoanStatus }) @IsOptional() @IsEnum(LoanStatus) status?: LoanStatus;
}

export class ListLoansQueryDto extends ListMyLoansQueryDto {
  @ApiPropertyOptional({ description: 'Loan number, borrower name or phone' })
  @IsOptional() @IsString() @MaxLength(100) search?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID() borrowerId?: string;
}
