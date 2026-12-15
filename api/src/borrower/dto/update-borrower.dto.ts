import { PartialType } from '@nestjs/swagger';
import { CreateBorrowerDto } from './create-borrower.dto.js';

export class UpdateBorrowerDto extends PartialType(CreateBorrowerDto) {}
