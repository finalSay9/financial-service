import { IsEnum, IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { KycDocumentType } from '../../generated/prisma/client.js';
import { Trim } from '../../common/validation.helpers.js';

export class SubmitKycDto {
  @ApiProperty({ enum: KycDocumentType })
  @IsEnum(KycDocumentType)
  documentType!: KycDocumentType;

  @ApiProperty({ example: 'AB123456', description: 'Letters, digits, spaces or dashes (5-30 chars)' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9\- ]{3,28}[A-Za-z0-9]$/, {
    message: 'Document number must be 5-30 characters: letters, digits, spaces or dashes',
  })
  documentNumber!: string;

  // TODO: ID photo upload (multipart or a signed-URL flow) once storage is chosen.
}
