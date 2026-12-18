import { Body, Controller, Headers, HttpCode, Ip, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BorrowerAuthService } from './borrower-auth.service.js';
import { LoginBorrowerDto } from './dto/login-borrower.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterBorrowerDto } from './dto/register-borrower.dto.js';
//N%r@rmpDRV2M7D
@ApiTags('Borrower auth')
@Controller('auth/borrower')
export class BorrowerAuthController {
  constructor(private readonly auth: BorrowerAuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  register(@Body() dto: RegisterBorrowerDto, @Ip() ip: string, @Headers('user-agent') userAgent?: string) {
    return this.auth.register(dto, { ip, userAgent });
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(@Body() dto: LoginBorrowerDto, @Ip() ip: string, @Headers('user-agent') userAgent?: string) {
    return this.auth.login(dto, { ip, userAgent });
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  refresh(@Body() dto: RefreshTokenDto, @Ip() ip: string, @Headers('user-agent') userAgent?: string) {
    return this.auth.refresh(dto.refreshToken, { ip, userAgent });
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Body() dto: RefreshTokenDto) {
    return this.auth.logout(dto.refreshToken);
  }
}
