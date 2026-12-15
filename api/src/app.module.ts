import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { StaffModule } from './staff/staff.module.js';
import { BorrowerModule } from './borrower/borrower.module.js';

@Module({
  imports: [AuthModule, StaffModule, BorrowerModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
