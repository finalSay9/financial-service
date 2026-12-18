import { PartialType } from '@nestjs/swagger';
import { CreateLoanDto } from './create-borrower.loan.dto.js';

export class UpdateLoanDto extends PartialType(CreateLoanDto) {}
