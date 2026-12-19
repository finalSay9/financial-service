import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BorrowerJwtAuthGuard } from '../auth/borrower-jwt-auth.guard.js';
import { LoanProductsService } from './loan-products.service.js';

@ApiTags('Loan products (borrower)')
@ApiBearerAuth('borrower-token')
@Controller('loan-products')
@UseGuards(BorrowerJwtAuthGuard)
export class LoanProductsController {
  constructor(private readonly products: LoanProductsService) {}

  @Get()
  list() {
    return this.products.listActive();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.findOne(id, true);
  }
}
