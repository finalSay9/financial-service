import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { StaffModule } from './staff/staff.module.js';
import { BorrowersModule } from './borrower/borrowers.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { resolve } from 'path';
import { LoansModule } from './loans/loans.module.js';
import { StatsModule } from './stats/stats.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { ReportsModule } from './reports/reports.module.js';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(process.cwd(), '../.env'), '.env'],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule, 
    StaffModule, 
    BorrowersModule, 
    LoansModule, 
    StatsModule, 
    PaymentsModule,
    ReportsModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
