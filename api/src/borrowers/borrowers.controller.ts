import { Body, Controller, Get, HttpCode, Ip, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BorrowerJwtAuthGuard } from '../auth/borrower-jwt-auth.guard.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { CurrentBorrower, type AuthenticatedBorrower } from '../common/decorators/current-borrower.decorator.js';
import { BorrowersService } from './borrowers.service.js';
import { SubmitKycDto } from './dto/submit-kyc.dto.js';
import { UpdateBorrowerProfileDto } from './dto/update-borrower-profile.dto.js';
import { KycService } from './kyc.service.js';

/** Everything here acts on the logged-in borrower only: there is no :id in these routes. */
@ApiTags('Borrower (self)')
@ApiBearerAuth('borrower-token')
@Controller('borrowers/me')
@UseGuards(BorrowerJwtAuthGuard)
export class BorrowersController {
  constructor(
    private readonly borrowers: BorrowersService,
    private readonly kyc: KycService,
  ) {}

  @Get()
  me(@CurrentBorrower() b: AuthenticatedBorrower) {
    return this.borrowers.getMe(b.id);
  }

  @Patch()
  update(@Body() dto: UpdateBorrowerProfileDto, @CurrentBorrower() b: AuthenticatedBorrower, @Ip() ip: string) {
    return this.borrowers.updateMe(b.id, dto, ip);
  }

  @Post('change-password')
  @HttpCode(200)
  changePassword(@Body() dto: ChangePasswordDto, @CurrentBorrower() b: AuthenticatedBorrower, @Ip() ip: string) {
    return this.borrowers.changePassword(b.id, dto, ip);
  }

  @Get('notifications')
  notifications(@CurrentBorrower() b: AuthenticatedBorrower) {
    return this.borrowers.notifications(b.id);
  }

  @Post('notifications/read-all')
  @HttpCode(200)
  readAll(@CurrentBorrower() b: AuthenticatedBorrower) {
    return this.borrowers.markAllRead(b.id);
  }

  @Post('kyc')
  submitKyc(@Body() dto: SubmitKycDto, @CurrentBorrower() b: AuthenticatedBorrower, @Ip() ip: string) {
    return this.kyc.submit(b.id, dto, ip);
  }

  @Get('kyc')
  kycHistory(@CurrentBorrower() b: AuthenticatedBorrower) {
    return this.kyc.myHistory(b.id);
  }
}
