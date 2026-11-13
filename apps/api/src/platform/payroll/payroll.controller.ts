import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { IsOptional, IsString } from 'class-validator';
import { PayrollService } from './payroll.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';

class PeriodDto {
  @IsOptional()
  @IsString()
  periodId?: string;

  @IsOptional()
  @IsString()
  runType?: string;
}

class EosDto {
  @IsString() employeeId!: string;
  @IsString() lastWorkingDay!: string;
}

@Controller('payroll')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('periods')
  periods(@CurrentUser() user: AuthUser) {
    return this.payroll.periods(user);
  }

  @Post('periods/ensure')
  ensurePeriod(@CurrentUser() user: AuthUser) {
    return this.payroll.ensureOpenPeriod(user);
  }

  @Get('runs')
  runs(@CurrentUser() user: AuthUser) {
    return this.payroll.runs(user);
  }

  @Get('analytics')
  analytics(@CurrentUser() user: AuthUser) {
    return this.payroll.analytics(user);
  }

  @Get('eos')
  listEos(@CurrentUser() user: AuthUser) {
    return this.payroll.listEos(user);
  }

  @Post('eos')
  calculateEos(@CurrentUser() user: AuthUser, @Body() dto: EosDto) {
    return this.payroll.calculateEos(user, dto);
  }

  @Get('structures')
  structures(@CurrentUser() user: AuthUser) {
    return this.payroll.listStructures(user);
  }

  @Post('structures')
  upsertStructure(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.upsertStructure(user, body);
  }

  @Post('structures/:id/active')
  setStructureActive(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.payroll.setStructureActive(user, id, Boolean(body.isActive));
  }

  @Post('structures/assign')
  assignStructure(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.assignStructure(user, body);
  }

  @Post('structures/preview')
  previewStructure(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.previewStructure(user, body);
  }

  @Get('assignments')
  assignments(@CurrentUser() user: AuthUser) {
    return this.payroll.listAssignments(user);
  }

  @Get('compensation')
  compensation(@CurrentUser() user: AuthUser) {
    return this.payroll.listCompensation(user);
  }

  @Get('revisions')
  revisions(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.payroll.listRevisions(user, status);
  }

  @Post('revisions')
  createRevision(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.createRevision(user, body);
  }

  @Post('revisions/:id/:action')
  transitionRevision(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('action')
    action: 'submit' | 'approve' | 'reject' | 'apply' | 'cancel',
  ) {
    return this.payroll.transitionRevision(user, id, action);
  }

  @Get('adjustments')
  adjustments(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.payroll.listAdjustments(user, status);
  }

  @Post('adjustments/preview')
  previewAdjustment(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.previewAdjustmentAmount(user, body);
  }

  @Post('adjustments')
  createAdjustment(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.createAdjustment(user, body);
  }

  @Post('adjustments/:id/cancel')
  cancelAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.payroll.cancelAdjustment(user, id);
  }

  @Get('benefits/plans')
  benefitPlans(@CurrentUser() user: AuthUser) {
    return this.payroll.listBenefitPlans(user);
  }

  @Get('benefits/plans/:id')
  benefitPlan(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.getBenefitPlan(user, id);
  }

  @Post('benefits/plans')
  upsertBenefitPlan(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.upsertBenefitPlan(user, body);
  }

  @Patch('benefits/plans/:id')
  updateBenefitPlan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.updateBenefitPlan(user, id, body);
  }

  @Get('benefits/enrollments')
  benefitEnrollments(@CurrentUser() user: AuthUser) {
    return this.payroll.listEmployeeBenefits(user);
  }

  @Post('benefits/enroll')
  enrollBenefit(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.payroll.enrollBenefit(user, body);
  }

  @Get('loans')
  loans(@CurrentUser() user: AuthUser) {
    return this.payroll.listLoans(user);
  }

  @Get('me/loans')
  myLoans(@CurrentUser() user: AuthUser) {
    return this.payroll.myLoans(user);
  }

  @Get('me/payslips')
  myPayslips(@CurrentUser() user: AuthUser) {
    return this.payroll.myPayslips(user);
  }

  @Get('runs/:id')
  getRun(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.getRun(user, id);
  }

  @Get('runs/:id/wps')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async wps(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const csv = await this.payroll.getWpsCsv(user, id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="wps-${id}.csv"`,
    );
    res.send(csv);
  }

  @Get('runs/:id/accounting-export')
  accountingExport(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.accountingExport(user, id);
  }

  @Post('runs')
  create(@CurrentUser() user: AuthUser, @Body() dto: PeriodDto) {
    return this.payroll.createRun(
      user,
      dto.periodId || undefined,
      dto.runType || 'REGULAR',
    );
  }

  @Post('runs/:id/calculate')
  calculate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.calculate(user, id);
  }

  @Post('runs/:id/review')
  review(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.submitForReview(user, id);
  }

  @Post('runs/:id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.approve(user, id);
  }

  @Post('runs/:id/lock')
  lock(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.lock(user, id);
  }

  @Post('runs/:id/export')
  markExported(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.markExported(user, id);
  }

  @Post('runs/:id/close')
  close(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payroll.closeRun(user, id);
  }

  @Get('gosi-config')
  listGosi(@CurrentUser() user: AuthUser) {
    return this.payroll.listGosiConfig(user);
  }

  @Post('gosi-config')
  upsertGosi(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeRatePct: number;
      employerRatePct: number;
      contributableBase?: string;
      effectiveFrom?: string;
      legalReviewNote?: string;
    },
  ) {
    return this.payroll.upsertGosiConfig(user, body);
  }
}
