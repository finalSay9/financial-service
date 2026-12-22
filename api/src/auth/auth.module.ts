import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { BorrowerAuthController } from './borrower-auth.controller.js';
import { BorrowerAuthService } from './borrower-auth.service.js';
import { BorrowerJwtStrategy } from './borrower-jwt.strategy.js';
import { StaffAuthController } from './staff-auth.controller.js';
import { StaffAuthService } from './staff-auth.service.js';
import { StaffJwtStrategy } from './staff-jwt.strategy.js';

@Module({
  imports: [PassportModule, JwtModule.register({})], // secrets are passed per sign() call
  controllers: [StaffAuthController, BorrowerAuthController],
  providers: [StaffAuthService, StaffJwtStrategy, BorrowerAuthService, BorrowerJwtStrategy],
})
export class AuthModule {}
