import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/index.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { BorrowersService } from './borrowers.service.js';
import { ListBorrowersQueryDto } from './dto/list-borrowers-query.dto.js';



@ApiTags('Admin: borrowers')
@ApiBearerAuth('access-token')
@Controller('admin/borrowers')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.LOAN_OFFICER, StaffRole.COMPLIANCE_OFFICER, StaffRole.SUPER_ADMIN)
export class AdminBorrowersController {
  constructor(private readonly borrowers: BorrowersService) {}

  @Get()
  list(@Query() query: ListBorrowersQueryDto) {
    return this.borrowers.list(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.borrowers.findOneForStaff(id);
  }
}
