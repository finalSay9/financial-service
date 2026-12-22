import { Controller, HttpCode, Ip, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { CurrentStaff, type AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { OverdueService } from './overdue.service.js';

@ApiTags('Admin: jobs')
@ApiBearerAuth('access-token')
@Controller('admin/jobs')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.SUPER_ADMIN)
export class AdminJobsController {
  constructor(private readonly overdue: OverdueService) {}

  /** Runs the daily overdue sweep now. Safe to run any time: it never charges the same installment twice. */
  @Post('overdue-sweep')
  @HttpCode(200)
  sweep(@CurrentStaff() staff: AuthenticatedStaff, @Ip() ip: string) {
    return this.overdue.runManually(staff.id, ip);
  }
}
