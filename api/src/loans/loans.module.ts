import { Module } from '@nestjs/common';
import { AdminJobsController } from './admin-jobs.controller.js';
import { AdjustmentsService } from './adjustments.service.js';
import { AdminLoanProductsController } from './admin-loan-products.controller.js';
import { AdminLoansController } from './admin-loans.controller.js';
import { BorrowerLoansController } from './borrower-loans.controller.js';
import { LoanProductsController } from './loan-products.controller.js';
import { LoanProductsService } from './loan-products.service.js';
import { LoanReviewService } from './loan-review.service.js';
import { LoansService } from './loans.service.js';
import { OverdueService } from './overdue.service.js';
import { RepaymentsService } from './repayments.service.js';

@Module({
  controllers: [LoanProductsController, AdminLoanProductsController, BorrowerLoansController, AdminLoansController, AdminJobsController],
  providers: [LoanProductsService, LoansService, LoanReviewService, RepaymentsService, OverdueService, AdjustmentsService],
  exports: [RepaymentsService],
})
export class LoansModule {}
