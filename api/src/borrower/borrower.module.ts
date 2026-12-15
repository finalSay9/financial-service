import { Module } from '@nestjs/common';
import { BorrowerService } from './borrower.service.js';
import { BorrowerController } from './borrower.controller.js';

@Module({
  controllers: [BorrowerController],
  providers: [BorrowerService],
})
export class BorrowerModule {}
