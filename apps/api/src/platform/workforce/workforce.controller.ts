import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { WorkforceService } from './workforce.service';

@Controller('workforce')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WorkforceController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get('dashboard')
  dashboard(
    @CurrentUser() user: AuthUser,
    @Query('departmentId') departmentId?: string,
    @Query('branchId') branchId?: string,
    @Query('managerId') managerId?: string,
    @Query('date') date?: string,
  ) {
    return this.workforce.dashboard(user, {
      departmentId,
      branchId,
      managerId,
      date,
    });
  }

  @Get('availability')
  availability(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.workforce.availability(user, date);
  }

  @Get('exceptions')
  exceptions(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.workforce.listExceptions(user, status);
  }

  @Post('exceptions/:id/resolve')
  resolveException(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body?: { note?: string },
  ) {
    return this.workforce.resolveException(user, id, body?.note);
  }

  @Post('clock')
  clock(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId?: string;
      eventType: 'IN' | 'OUT' | 'BREAK_START' | 'BREAK_END';
      punchedAt?: string;
      source?: string;
      isRemote?: boolean;
      notes?: string;
    },
  ) {
    return this.workforce.clock(user, body);
  }

  @Post('calculations/daily')
  dailyCalc(@CurrentUser() user: AuthUser, @Body() body?: { date?: string }) {
    return this.workforce.runDailyCalculations(user, body?.date);
  }

  @Get('policies/attendance')
  attendancePolicies(@CurrentUser() user: AuthUser) {
    return this.workforce.listAttendancePolicies(user);
  }

  @Post('policies/attendance')
  upsertAttendancePolicy(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.upsertAttendancePolicy(user, body);
  }

  @Get('policies/overtime')
  otPolicies(@CurrentUser() user: AuthUser) {
    return this.workforce.listOvertimePolicies(user);
  }

  @Post('policies/overtime')
  upsertOtPolicy(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.upsertOvertimePolicy(user, body);
  }

  @Post('overtime')
  createOt(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.createOvertime(user, body);
  }

  @Get('shifts/swaps')
  swaps(@CurrentUser() user: AuthUser) {
    return this.workforce.listShiftSwaps(user);
  }

  @Post('shifts/swaps')
  requestSwap(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.requestShiftSwap(user, body);
  }

  @Post('shifts/swaps/:id/decide')
  decideSwap(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.workforce.decideShiftSwap(user, id, Boolean(body.approve));
  }

  @Post('shifts/assign-bulk')
  assignBulk(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      shiftId: string;
      employeeIds: string[];
      from: string;
      to: string;
      publish?: boolean;
    },
  ) {
    return this.workforce.assignShiftBulk(user, body);
  }

  @Get('timesheets')
  timesheets(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.workforce.listTimesheets(user, status);
  }

  @Post('timesheets')
  upsertTimesheet(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.upsertTimesheet(user, body);
  }

  @Post('timesheets/:id/transition')
  transitionTimesheet(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: 'submit' | 'approve' | 'reject' | 'lock'; note?: string },
  ) {
    return this.workforce.transitionTimesheet(user, id, body.action, body.note);
  }

  @Get('plans')
  plans(@CurrentUser() user: AuthUser) {
    return this.workforce.listPlans(user);
  }

  @Post('plans')
  upsertPlan(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.upsertPlan(user, body);
  }

  @Get('devices')
  devices(@CurrentUser() user: AuthUser) {
    return this.workforce.listDevices(user);
  }

  @Post('devices')
  registerDevice(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workforce.registerDevice(user, body);
  }

  @Post('devices/import')
  importEvents(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      deviceId: string;
      events: Array<{
        employeeNumber?: string;
        employeeId?: string;
        eventType: string;
        punchedAt: string;
        deviceEventRef?: string;
      }>;
    },
  ) {
    return this.workforce.importDeviceEvents(user, body);
  }

  @Get('reports')
  reports(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
  ) {
    return this.workforce.reports(user, { from, to, type });
  }
}
