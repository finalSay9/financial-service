import { Module } from '@nestjs/common';
import { AdminLoanProductsController } from './admin-loan-products.controller.js';
import { AdminLoansController } from './admin-loan-products.controller.js';
import { BorrowerLoansController } from './borrower-loans.controller.js';
import { LoanProductsController } from './loan-products.controller.js';
import { LoanProductsService } from './loan-products.service.js';
import { LoanReviewService } from './loan-review.service.js';
import { LoansService } from './loans.service.js';
import { RepaymentsService } from './repayments.service.js';

@Module({
  controllers: [LoanProductsController, AdminLoanProductsController, BorrowerLoansController, AdminLoansController],
  providers: [LoanProductsService, LoansService, LoanReviewService, RepaymentsService],
})
export class LoansModule {}
