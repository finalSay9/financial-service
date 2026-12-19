import { PartialType } from '@nestjs/swagger';
import { CreateLoanProductDto } from './create-loan-product.dto.js';

/** Changes never touch existing loans: each loan keeps its own snapshot of the terms. */
export class UpdateLoanProductDto extends PartialType(CreateLoanProductDto) {}
