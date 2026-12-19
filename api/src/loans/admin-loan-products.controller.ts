import { Body, Controller, Get, Ip, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { CurrentStaff, type AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CreateLoanProductDto } from './dto/create-loan-product.dto.js';
import { UpdateLoanProductDto } from './dto/update-loan-product.dto.js';
import { LoanProductsService } from './loan-products.service.js';

@ApiTags('Admin: loan products')
@ApiBearerAuth('access-token')
@Controller('admin/loan-products')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.LOAN_OFFICER, StaffRole.ACCOUNTANT, StaffRole.COMPLIANCE_OFFICER, StaffRole.SUPER_ADMIN)
export class AdminLoanProductsController {
  constructor(private readonly products: LoanProductsService) {}

  @Get()
  list(@Query('includeInactive', new ParseBoolPipe({ optional: true })) includeInactive?: boolean) {
    return this.products.list(includeInactive ?? true);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.products.findOne(id);
  }

  @Post()
  @Roles(StaffRole.SUPER_ADMIN)
  create(@Body() dto: CreateLoanProductDto, @CurrentStaff() staff: AuthenticatedStaff, @Ip() ip: string) {
    return this.products.create(dto, staff.id, ip);
  }

  @Patch(':id')
  @Roles(StaffRole.SUPER_ADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLoanProductDto, @CurrentStaff() staff: AuthenticatedStaff, @Ip() ip: string) {
    return this.products.update(id, dto, staff.id, ip);
  }
}
