import { Body, Controller, Get, HttpCode, Ip, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { CurrentStaff, type AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ListKycQueryDto } from './dto/list-kyc-query.dto.js';
import { ReviewKycDto } from './dto/review-kyc.dto.js';
import { KycService } from './kyc.service.js';

@ApiTags('Admin: KYC')
@ApiBearerAuth('access-token')
@Controller('admin/kyc')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.COMPLIANCE_OFFICER, StaffRole.SUPER_ADMIN)
export class AdminKycController {
  constructor(private readonly kyc: KycService) {}

  @Get()
  list(@Query() query: ListKycQueryDto) {
    return this.kyc.listForReview(query);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string, @CurrentStaff() staff: AuthenticatedStaff, @Ip() ip: string) {
    return this.kyc.getForReview(id, staff.id, ip);
  }

  @Post(':id/review')
  @HttpCode(200)
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewKycDto,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.kyc.review(id, dto, staff.id, ip);
  }
}
