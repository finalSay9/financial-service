import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { KycStatus } from '../../generated/prisma/client.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class ListKycQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: KycStatus, description: 'Defaults to PENDING + NEEDS_REVIEW' })
  @IsOptional()
  @IsEnum(KycStatus)
  status?: KycStatus;
}
