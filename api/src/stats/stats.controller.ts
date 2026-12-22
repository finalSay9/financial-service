import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { StatsService } from './stats.service.js';

@ApiTags('Admin: stats')
@ApiBearerAuth('access-token')
@Controller('admin/stats')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.LOAN_OFFICER, StaffRole.ACCOUNTANT, StaffRole.COMPLIANCE_OFFICER, StaffRole.SUPER_ADMIN)
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('overview')
  overview() {
    return this.stats.overview();
  }
}
