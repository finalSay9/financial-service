import { Body, Controller, Get, HttpCode, Ip, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '../generated/prisma/client.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { StaffJwtAuthGuard } from '../auth/staff-jwt-auth.guard.js';
import { CurrentStaff, type AuthenticatedStaff } from '../common/decorators/current-staff.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { LoanReasonDto, RefundExcessDto, WaivePenaltyDto } from './dto/loan-adjustments.dto.js';
import { ListLoansQueryDto } from './dto/list-loans-query.dto.js';
import { LoanNoteDto, RejectLoanDto } from './dto/loan-review.dto.js';
import { RecordPaymentDto } from './dto/record-payment.dto.js';
import { AdjustmentsService } from './adjustments.service.js';
import { LoanReviewService } from './loan-review.service.js';
import { RepaymentsService } from './repayments.service.js';

@ApiTags('Admin: loans')
@ApiBearerAuth('access-token')
@Controller('admin/loans')
@UseGuards(StaffJwtAuthGuard, RolesGuard)
@Roles(StaffRole.LOAN_OFFICER, StaffRole.ACCOUNTANT, StaffRole.COMPLIANCE_OFFICER, StaffRole.SUPER_ADMIN) // read access
export class AdminLoansController {
  constructor(
    private readonly review: LoanReviewService,
    private readonly repayments: RepaymentsService,
    private readonly adjustments: AdjustmentsService,
  ) {}

  @Get()
  list(@Query() query: ListLoansQueryDto) {
    return this.review.list(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.review.findOne(id);
  }

  // ---- Underwriting: loan officers ----

  @Post(':id/start-review') @HttpCode(200) @Roles(StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  startReview(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LoanNoteDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.review.startReview(id, dto.note, { id: s.id, ip });
  }

  @Post(':id/approve') @HttpCode(200) @Roles(StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  approve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LoanNoteDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.review.approve(id, dto.note, { id: s.id, ip });
  }

  @Post(':id/reject') @HttpCode(200) @Roles(StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectLoanDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.review.reject(id, dto.reason, { id: s.id, ip });
  }

  // ---- Money out: accountants ----

  @Post(':id/disburse') @HttpCode(200) @Roles(StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
  disburse(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LoanNoteDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.review.disburse(id, dto.note, { id: s.id, ip });
  }

  // ---- Money in ----

  @Post(':id/payments') @HttpCode(200) @Roles(StaffRole.ACCOUNTANT, StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  recordPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordPaymentDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.repayments.record(id, dto, { id: s.id, ip });
  }

  // ---- Corrections ----

  @Post(':id/mark-defaulted') @HttpCode(200) @Roles(StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  markDefaulted(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LoanReasonDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string) {
    return this.review.markDefaulted(id, dto.reason, { id: s.id, ip });
  }

  // A concession on money owed: change the roles on this one line to match your policy.
  @Post(':id/installments/:number/waive-penalty') @HttpCode(200) @Roles(StaffRole.LOAN_OFFICER, StaffRole.SUPER_ADMIN)
  waivePenalty(
    @Param('id', ParseUUIDPipe) id: string, @Param('number', ParseIntPipe) installmentNumber: number,
    @Body() dto: WaivePenaltyDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string,
  ) {
    return this.adjustments.waivePenalty(id, installmentNumber, dto, { id: s.id, ip });
  }

  @Post(':id/transactions/:transactionId/refund-excess') @HttpCode(200) @Roles(StaffRole.ACCOUNTANT, StaffRole.SUPER_ADMIN)
  refundExcess(
    @Param('id', ParseUUIDPipe) id: string, @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: RefundExcessDto, @CurrentStaff() s: AuthenticatedStaff, @Ip() ip: string,
  ) {
    return this.adjustments.refundExcess(id, transactionId, dto, { id: s.id, ip });
  }
}
