import { Module } from '@nestjs/common';
import { LoanProductsService } from './loan-products.service.js';
import { LoanProductsController } from './loan-products.controller.js';

@Module({
  controllers: [LoanProductsController],
  providers: [LoanProductsService],
})
export class LoanProductsModule {}
