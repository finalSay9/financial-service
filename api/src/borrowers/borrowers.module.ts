import { Module } from '@nestjs/common';
import { AdminBorrowersController } from './admin-borrowers.controller.js';
import { AdminKycController } from './admin-kyc.controller.js';
import { BorrowersController } from './borrowers.controller.js';
import { BorrowersService } from './borrowers.service.js';
import { KycService } from './kyc.service.js';

@Module({
  controllers: [BorrowersController, AdminBorrowersController, AdminKycController],
  providers: [BorrowersService, KycService],
  exports: [BorrowersService, KycService],
})
export class BorrowersModule {}
