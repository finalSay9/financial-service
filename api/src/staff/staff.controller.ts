import {
  Body, Controller, Get, Header, HttpCode, Ip, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../../prisma/generated/prisma/index.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { AllowWhilePasswordChangeRequired } from '../common/decorators/allow-password-change.decorator.js';
//import { AuthenticatedStaff, CurrentStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CreateStaffDto } from  '../staff/dto/create-staff.dto.js';
import { ListStaffQueryDto } from '../staff/dto/list-staff-query.dto.js';
import { UpdateStaffDto } from '../staff/dto/update-staff.dto.js';
import { StaffService } from '../staff/staff.service.js';
import { type AuthenticatedStaff, CurrentStaff } from '../common/decorators/current-staff.decorator.js';

@ApiTags('Staff')
@ApiBearerAuth()
@Controller('staff')
@UseGuards(StaffJwtAuthGuard, RolesGuard) // order matters: authenticate, then authorize
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  // ---------- Any logged-in staff member ----------
  // Declared BEFORE ':id' routes so "me" is not parsed as an id.

  @Get('me')
  @AllowWhilePasswordChangeRequired()
  me(@CurrentStaff() staff: AuthenticatedStaff) {
    return this.staffService.findOne(staff.id);
  }

  @Post('me/change-password')
  @HttpCode(200)
  @AllowWhilePasswordChangeRequired()
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.changeOwnPassword(staff.id, dto, ip);
  }

  // ---------- Super admin only ----------

  @Post()
  @Roles(StaffRole.SUPER_ADMIN)
  @Header('Cache-Control', 'no-store') // the response contains a temporary password
  create(
    @Body() dto: CreateStaffDto,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.create(dto, { staffId: staff.id, ipAddress: ip });
  }

  @Get()
  @Roles(StaffRole.SUPER_ADMIN)
  findAll(@Query() query: ListStaffQueryDto) {
    return this.staffService.findAll(query);
  }

  @Get(':id')
  @Roles(StaffRole.SUPER_ADMIN)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffService.findOne(id);
  }

  @Patch(':id')
  @Roles(StaffRole.SUPER_ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.update(id, dto, { staffId: staff.id, ipAddress: ip });
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  @Roles(StaffRole.SUPER_ADMIN)
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.deactivate(id, { staffId: staff.id, ipAddress: ip });
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @Roles(StaffRole.SUPER_ADMIN)
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.reactivate(id, { staffId: staff.id, ipAddress: ip });
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  @Roles(StaffRole.SUPER_ADMIN)
  @Header('Cache-Control', 'no-store')
  resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Ip() ip: string,
  ) {
    return this.staffService.resetPassword(id, { staffId: staff.id, ipAddress: ip });
  }
}
