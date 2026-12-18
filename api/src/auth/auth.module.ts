import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { JwtModule } from '@nestjs/jwt';
import { StaffJwtStrategy } from './staff-jwt.strategy.js';
import { BorrowerAuthController } from './borrower-auth.controller.js';
import { BorrowerAuthService } from './borrower-auth.service.js';
import { BorrowerJwtStrategy } from './borrower-jwt.strategy.js';


@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [AuthController, BorrowerAuthController],
  providers: [AuthService, BorrowerAuthService, StaffJwtStrategy, BorrowerJwtStrategy],
})
export class AuthModule {}
