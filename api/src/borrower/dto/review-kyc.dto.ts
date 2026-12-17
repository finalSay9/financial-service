import { IsIn, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/validation.helpers.js';

export class ReviewKycDto {
  @ApiProperty({ enum: ['VERIFIED', 'REJECTED'] })
  @IsIn(['VERIFIED', 'REJECTED'])
  decision!: 'VERIFIED' | 'REJECTED';

  @ApiPropertyOptional({ description: 'Required when rejecting. Shown to the borrower.' })
  @ValidateIf((o: ReviewKycDto) => o.decision === 'REJECTED')
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'A reason is required when rejecting' })
  @MaxLength(500)
  reason?: string;
}
