import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import {
  AuthUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('settings')
  settings(@CurrentUser() user: AuthUser) {
    return this.analytics.settings(user);
  }

  @Get('executive')
  executive(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.analytics.executive(user, { from, to, departmentId });
  }

  @Get('workforce')
  workforce(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.workforce(user, { from, to });
  }

  @Get('payroll')
  payroll(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.payrollAnalytics(user, { from, to });
  }

  @Get('performance')
  performance(@CurrentUser() user: AuthUser) {
    return this.analytics.performanceAnalytics(user);
  }

  @Get('learning')
  learning(@CurrentUser() user: AuthUser) {
    return this.analytics.learningAnalytics(user);
  }

  @Get('engagement')
  engagement(@CurrentUser() user: AuthUser) {
    return this.analytics.engagementAnalytics(user);
  }

  @Get('recruitment')
  recruitment(@CurrentUser() user: AuthUser) {
    return this.analytics.recruitmentAnalytics(user);
  }

  @Get('forecasting')
  forecasting(@CurrentUser() user: AuthUser) {
    return this.analytics.forecasting(user);
  }

  @Get('insights')
  insights(@CurrentUser() user: AuthUser) {
    return this.analytics.listInsights(user);
  }

  @Post('insights/generate')
  generateInsights(@CurrentUser() user: AuthUser) {
    return this.analytics.generateInsights(user);
  }

  @Post('insights/:id/ack')
  ackInsight(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.analytics.ackInsight(user, id, body.status);
  }

  @Get('reports/templates')
  templates(@CurrentUser() user: AuthUser) {
    return this.analytics.listTemplates(user);
  }

  @Get('reports/saved')
  saved(@CurrentUser() user: AuthUser) {
    return this.analytics.listSavedReports(user);
  }

  @Post('reports/saved')
  saveReport(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.analytics.saveReport(user, body);
  }

  @Post('reports/run')
  runReport(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.analytics.runReport(user, body);
  }

  @Post('reports/export')
  exportReport(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.analytics.exportReportCsv(user, body);
  }

  @Delete('reports/saved/:id')
  deleteReport(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.analytics.deleteSavedReport(user, id);
  }

  @Post('ai/ask')
  askAi(
    @CurrentUser() user: AuthUser,
    @Body() body: { message: string },
  ) {
    return this.analytics.askAi(user, String(body.message ?? ''));
  }
}
