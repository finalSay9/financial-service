import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { LoanService } from './loan.service.js';
import { CreateLoanDto } from './dto/create-borrower.loan.dto.js';
import { UpdateLoanDto } from './dto/update-loan.dto.js';

@Controller('loan')
export class LoanController {
  constructor(private readonly loanService: LoanService) {}

 
}
