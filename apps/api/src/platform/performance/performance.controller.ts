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
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { PerformanceMgmtService } from './performance.service';

@Controller('pm')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PerformanceController {
  constructor(private readonly pm: PerformanceMgmtService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.pm.dashboard(user);
  }

  @Get('cycles')
  cycles(@CurrentUser() user: AuthUser) {
    return this.pm.listCycles(user);
  }

  @Post('cycles')
  upsertCycle(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.upsertCycle(user, body);
  }

  @Post('cycles/:id/open')
  openCycle(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.openCycle(user, id);
  }

  @Post('cycles/:id/generate-reviews')
  generateReviews(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.generateReviews(user, id);
  }

  @Get('goals')
  goals(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
    @Query('level') level?: string,
    @Query('cycleId') cycleId?: string,
  ) {
    return this.pm.listGoals(user, { employeeId, level, cycleId });
  }

  @Post('goals')
  upsertGoal(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.upsertGoal(user, body);
  }

  @Post('key-results/:id/progress')
  updateKr(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { currentValue?: number; progress?: number; status?: string },
  ) {
    return this.pm.updateKeyResult(user, id, body);
  }

  @Get('me/goals')
  myGoals(@CurrentUser() user: AuthUser) {
    return this.pm.myGoals(user);
  }

  @Get('reviews')
  reviews(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.pm.listReviews(user, status);
  }

  @Get('reviews/:id')
  getReview(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.getReview(user, id);
  }

  @Post('reviews/:id/feedback')
  feedback(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      feedbackType: string;
      score: number;
      comments?: string;
      answers?: unknown;
      isConfidential?: boolean;
    },
  ) {
    return this.pm.submitFeedback(user, id, body);
  }

  @Post('reviews/:id/finalize')
  finalize(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.finalizeReview(user, id);
  }

  @Post('reviews/:id/acknowledge')
  acknowledge(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.acknowledgeReview(user, id);
  }

  @Get('me/reviews')
  myReviews(@CurrentUser() user: AuthUser) {
    return this.pm.myReviews(user);
  }

  @Get('competencies')
  competencies(@CurrentUser() user: AuthUser) {
    return this.pm.listCompetencies(user);
  }

  @Post('competencies')
  upsertCompetency(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.upsertCompetency(user, body);
  }

  @Post('competencies/assess')
  assess(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.assessCompetency(user, body);
  }

  @Get('competencies/gaps/:employeeId')
  gaps(@CurrentUser() user: AuthUser, @Param('employeeId') employeeId: string) {
    return this.pm.competencyGaps(user, employeeId);
  }

  @Get('calibration')
  calibration(@CurrentUser() user: AuthUser) {
    return this.pm.listCalibrations(user);
  }

  @Post('calibration')
  createCalibration(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.createCalibration(user, body);
  }

  @Post('calibration/:id/adjust')
  adjust(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: { reviewId: string; adjustedScore: number; comments?: string },
  ) {
    return this.pm.calibrateReview(user, id, body);
  }

  @Get('pip')
  pips(@CurrentUser() user: AuthUser) {
    return this.pm.listPips(user);
  }

  @Post('pip')
  createPip(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.createPip(user, body);
  }

  @Post('pip/:id/:action')
  transitionPip(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('action')
    action:
      | 'activate'
      | 'extend'
      | 'complete_success'
      | 'complete_fail'
      | 'cancel'
      | 'ack',
  ) {
    return this.pm.transitionPip(user, id, action);
  }

  @Get('development')
  development(@CurrentUser() user: AuthUser) {
    return this.pm.listDevelopment(user);
  }

  @Post('development')
  upsertDevelopment(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.upsertDevelopment(user, body);
  }

  @Get('compensation-recs')
  compRecs(@CurrentUser() user: AuthUser) {
    return this.pm.listCompRecs(user);
  }

  @Post('compensation-recs')
  createCompRec(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.pm.createCompRec(user, body);
  }

  @Post('compensation-recs/:id/convert')
  convertCompRec(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.pm.convertCompRecToRevision(user, id);
  }
}
