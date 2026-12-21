import { Body, Controller, Get, Ip, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BorrowerJwtAuthGuard } from '../auth/borrower-jwt-auth.guard.js';
import { CurrentBorrower, type AuthenticatedBorrower } from '../common/decorators/current-borrower.decorator.js';
import { InitiatePaymentDto } from './dto/initiate-payment.dto.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('Borrower payments')
@ApiBearerAuth('borrower-token')
@Controller('loans/:loanId/payments')
@UseGuards(BorrowerJwtAuthGuard)
export class BorrowerPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  initiate(
    @Param('loanId', ParseUUIDPipe) loanId: string,
    @Body() dto: InitiatePaymentDto,
    @CurrentBorrower() b: AuthenticatedBorrower,
    @Ip() ip: string,
  ) {
    return this.payments.initiate(b.id, loanId, dto, ip);
  }

  @Get(':transactionId')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  status(
    @Param('loanId', ParseUUIDPipe) loanId: string,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @CurrentBorrower() b: AuthenticatedBorrower,
  ) {
    return this.payments.status(b.id, loanId, transactionId);
  }
}
