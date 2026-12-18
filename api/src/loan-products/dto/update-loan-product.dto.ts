import { PartialType } from '@nestjs/swagger';
import { CreateLoanProductDto } from './create-loan-product.dto.js';

export class UpdateLoanProductDto extends PartialType(CreateLoanProductDto) {}
