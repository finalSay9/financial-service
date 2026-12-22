import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { BorrowersModule } from './borrowers/borrowers.module.js';
import { LoansModule } from './loans/loans.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { StaffModule } from './staff/staff.module.js';
import { StatsModule } from './stats/stats.module.js';

// Fail at startup, not at the first request, if configuration is missing.
function validateEnv(config: Record<string, unknown>) {
  for (const key of ['DATABASE_URL', 'JWT_STAFF_SECRET', 'JWT_BORROWER_SECRET', 'JWT_ACCESS_TTL', 'JWT_REFRESH_TTL', 'KYC_ENCRYPTION_KEY', 'KYC_HASH_SECRET', 'PAYMENT_WEBHOOK_SECRET']) {
    if (!config[key]) throw new Error(`Missing required environment variable: ${key}`);
  }
  if (String(config.JWT_STAFF_SECRET).length < 32) {
    throw new Error('JWT_STAFF_SECRET must be at least 32 characters');
  }
  if (String(config.JWT_BORROWER_SECRET).length < 32) {
    throw new Error('JWT_BORROWER_SECRET must be at least 32 characters');
  }
  if (config.JWT_BORROWER_SECRET === config.JWT_STAFF_SECRET) {
    throw new Error('JWT_BORROWER_SECRET and JWT_STAFF_SECRET must be different');
  }
  if (Buffer.from(String(config.KYC_ENCRYPTION_KEY), 'base64').length !== 32) {
    throw new Error('KYC_ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)');
  }
  if (String(config.KYC_HASH_SECRET).length < 16) {
    throw new Error('KYC_HASH_SECRET must be at least 16 characters');
  }
  return config;
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    StaffModule,
    BorrowersModule,
    LoansModule,
    StatsModule,
    PaymentsModule,
    ReportsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
