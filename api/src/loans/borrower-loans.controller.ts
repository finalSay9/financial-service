import { Body, Controller, Get, HttpCode, Ip, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BorrowerJwtAuthGuard } from '../auth/borrower-jwt-auth.guard.js';
import { CurrentBorrower, type AuthenticatedBorrower } from '../common/decorators/current-borrower.decorator.js';
import { ApplyLoanDto } from './dto/apply-loan.dto.js';
import { ListMyLoansQueryDto } from './dto/list-loans-query.dto.js';
import { QuoteLoanDto } from './dto/quote-loan.dto.js';
import { LoansService } from './loans.service.js';

/** Every route is scoped to the logged-in borrower; there is no way to name another borrower. */
@ApiTags('Borrower loans')
@ApiBearerAuth('borrower-token')
@Controller('loans')
@UseGuards(BorrowerJwtAuthGuard)
export class BorrowerLoansController {
  constructor(private readonly loans: LoansService) {}

  @Post('quote')
  @HttpCode(200)
  quote(@Body() dto: QuoteLoanDto) {
    return this.loans.quote(dto);
  }

  @Post()
  apply(@Body() dto: ApplyLoanDto, @CurrentBorrower() b: AuthenticatedBorrower, @Ip() ip: string) {
    return this.loans.apply(b.id, dto, ip);
  }

  @Get()
  list(@Query() query: ListMyLoansQueryDto, @CurrentBorrower() b: AuthenticatedBorrower) {
    return this.loans.listMine(b.id, query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentBorrower() b: AuthenticatedBorrower) {
    return this.loans.getMine(b.id, id);
  }

  @Get(':id/transactions')
  transactions(@Param('id', ParseUUIDPipe) id: string, @CurrentBorrower() b: AuthenticatedBorrower) {
    return this.loans.listMyTransactions(b.id, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentBorrower() b: AuthenticatedBorrower, @Ip() ip: string) {
    return this.loans.cancel(b.id, id, ip);
  }
}
