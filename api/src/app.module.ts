import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { StaffModule } from './staff/staff.module.js';
import { BorrowersModule } from './borrower/borrowers.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { resolve } from 'path';
import { LoansModule } from './loans/loans.module.js';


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
    BorrowersModule, LoansModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
