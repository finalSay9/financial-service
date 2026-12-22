import { Controller, Get, Ip, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { CurrentStaff, type AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ExportLoansQueryDto, ExportTransactionsQueryDto } from './dto/export-query.dto.js';
import { ReportsService, type CsvFile } from './reports.service.js';

@ApiTags('Admin: reports')
@ApiBearerAuth('access-token')
@Controller('admin/reports')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.LOAN_OFFICER, StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('arrears')
  arrears() {
    return this.reports.arrears();
  }

  // Exports contain personal data: accountants and super admins only.
  @Get('export/arrears.csv') @Roles(StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
  async exportArrears(@CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    return this.send(res, await this.reports.exportArrears({ id: s.id, ip }));
  }

  @Get('export/transactions.csv') @Roles(StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
  async exportTransactions(@Query() q: ExportTransactionsQueryDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    return this.send(res, await this.reports.exportTransactions(q, { id: s.id, ip }));
  }

  @Get('export/loans.csv') @Roles(StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
  async exportLoans(@Query() q: ExportLoansQueryDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    return this.send(res, await this.reports.exportLoans(q.status, { id: s.id, ip }));
  }

  private send(res: Response, file: CsvFile) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return file.content;
  }
}
