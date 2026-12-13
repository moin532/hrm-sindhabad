import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LeaveService } from './leave.service';
import { LeaveAccrualService } from './leave-accrual.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';

class CreateLeaveDto {
  @IsString() employeeId!: string;
  @IsString() leaveTypeId!: string;
  @IsString() startDate!: string;
  @IsString() endDate!: string;
  @Type(() => Number) @IsNumber() days!: number;
  @IsOptional() @IsString() reason?: string;
}

class DecideDto {
  @IsOptional() @IsBoolean() approve?: boolean;
  @IsOptional()
  @IsString()
  action?: 'APPROVE' | 'REJECT' | 'RETURN';
  @IsOptional() @IsString() note?: string;
}

class MonthlyAccrualDto {
  @Type(() => Number) @IsNumber() year!: number;
  @Type(() => Number) @IsNumber() month!: number;
  @IsOptional() @IsBoolean() dryRun?: boolean;
  @IsOptional() @IsString() leaveTypeId?: string;
}

class CarryForwardDto {
  @Type(() => Number) @IsNumber() fromYear!: number;
  @Type(() => Number) @IsNumber() toYear!: number;
  @IsOptional() @IsBoolean() dryRun?: boolean;
}

class BalanceAdjustDto {
  @IsString() employeeId!: string;
  @IsString() leaveTypeId!: string;
  @Type(() => Number) @IsNumber() year!: number;
  @Type(() => Number) @IsNumber() amount!: number;
  @IsString() reason!: string;
}

class LeaveTypeDto {
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() nameEn?: string;
  @IsOptional() @IsString() nameAr?: string;
  @IsOptional() @IsBoolean() paid?: boolean;
  @IsOptional()
  annualQuota?: number | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Controller('leave')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LeaveController {
  constructor(
    private readonly leave: LeaveService,
    private readonly accrual: LeaveAccrualService,
  ) {}

  @Get('types')
  types(
    @CurrentUser() user: AuthUser,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.leave.types(user, {
      includeInactive:
        includeInactive === '1' || includeInactive === 'true',
    });
  }

  @Post('types')
  createType(@CurrentUser() user: AuthUser, @Body() dto: LeaveTypeDto) {
    return this.leave.createType(user, {
      code: dto.code ?? '',
      nameEn: dto.nameEn ?? '',
      nameAr: dto.nameAr,
      paid: dto.paid,
      annualQuota: dto.annualQuota,
    });
  }

  @Patch('types/:id')
  updateType(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: LeaveTypeDto,
  ) {
    return this.leave.updateType(user, id, dto);
  }

  @Delete('types/:id')
  deleteType(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.leave.deleteType(user, id);
  }

  @Get('requests')
  requests(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.leave.requests(user, status);
  }

  @Get('balances')
  balances(@CurrentUser() user: AuthUser) {
    return this.leave.balances(user);
  }

  @Get('calendar')
  calendar(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('scope') scope?: 'company' | 'team',
  ) {
    return this.leave.calendar(user, { from, to, scope });
  }

  @Post('requests')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateLeaveDto) {
    return this.leave.createRequest(user, dto);
  }

  @Post('requests/:id/decide')
  decide(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: DecideDto,
  ) {
    return this.leave.decide(user, id, dto);
  }

  @Post('requests/:id/cancel')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto?: { note?: string },
  ) {
    return this.leave.cancel(user, id, dto?.note);
  }

  @Post('accrual/monthly')
  monthlyAccrual(
    @CurrentUser() user: AuthUser,
    @Body() dto: MonthlyAccrualDto,
  ) {
    return this.accrual.runMonthlyAccrual(user, {
      year: dto.year,
      month: dto.month,
      dryRun: dto.dryRun,
      leaveTypeId: dto.leaveTypeId,
    });
  }

  @Post('accrual/carry-forward')
  carryForward(@CurrentUser() user: AuthUser, @Body() dto: CarryForwardDto) {
    return this.accrual.runCarryForward(user, {
      fromYear: dto.fromYear,
      toYear: dto.toYear,
      dryRun: dto.dryRun,
    });
  }

  @Post('balances/adjust')
  adjustBalance(@CurrentUser() user: AuthUser, @Body() dto: BalanceAdjustDto) {
    return this.accrual.adjustBalance(user, {
      employeeId: dto.employeeId,
      leaveTypeId: dto.leaveTypeId,
      year: dto.year,
      amount: dto.amount,
      reason: dto.reason,
    });
  }

  @Get('ledger')
  ledger(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
    @Query('year') year?: string,
  ) {
    return this.accrual.ledger(
      user,
      employeeId,
      year !== undefined ? Number(year) : undefined,
    );
  }
}
