import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { EngagementService } from './engagement.service';
import {
  AuthUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';

@Controller('engagement')
export class EngagementController {
  constructor(private readonly service: EngagementService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.service.dashboard(user);
  }

  @Get('reports')
  reports(@CurrentUser() user: AuthUser) {
    return this.service.reports(user);
  }

  @Get('campaigns')
  campaigns(@CurrentUser() user: AuthUser) {
    return this.service.listCampaigns(user);
  }

  @Post('campaigns')
  upsertCampaign(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.upsertCampaign(user, body);
  }

  @Post('campaigns/:id/status')
  campaignStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.service.transitionCampaign(user, id, body.status);
  }

  @Get('surveys')
  surveys(@CurrentUser() user: AuthUser) {
    return this.service.listSurveys(user);
  }

  @Post('surveys')
  upsertSurvey(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.upsertSurvey(user, body);
  }

  @Post('surveys/:id/publish')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.publishSurvey(user, id);
  }

  @Post('surveys/:id/close')
  close(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.closeSurvey(user, id);
  }

  @Get('surveys/:id/analytics')
  analytics(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.surveyAnalytics(user, id);
  }

  @Get('surveys/:id/raw-responses')
  raw(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.listRawResponses(user, id);
  }

  @Post('pulse/tick')
  pulseTick(@CurrentUser() user: AuthUser) {
    return this.service.runPulseTick(user);
  }

  @Get('my/surveys')
  mySurveys(@CurrentUser() user: AuthUser) {
    return this.service.mySurveys(user);
  }

  @Post('surveys/:id/submit')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { answers: Record<string, unknown> },
  ) {
    return this.service.submitSurvey(user, id, body.answers ?? {});
  }

  @Get('recognition')
  recognition(@CurrentUser() user: AuthUser) {
    return this.service.listRecognition(user);
  }

  @Post('recognition')
  give(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.giveRecognition(user, body);
  }

  @Post('recognition/:id/decide')
  decideRec(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.service.decideRecognition(user, id, Boolean(body.approve));
  }

  @Get('points/balance')
  points(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.service.pointsBalance(user, employeeId);
  }

  @Post('points/grant')
  grantPoints(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.grantPoints(user, body);
  }

  @Get('rewards')
  rewards(@CurrentUser() user: AuthUser) {
    return this.service.listRewards(user);
  }

  @Post('rewards')
  upsertReward(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.upsertReward(user, body);
  }

  @Post('rewards/:id/redeem')
  redeem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.redeemReward(user, id);
  }

  @Get('redemptions')
  redemptions(@CurrentUser() user: AuthUser) {
    return this.service.listRedemptions(user);
  }

  @Post('redemptions/:id/decide')
  decideRed(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.service.decideRedemption(user, id, Boolean(body.approve));
  }

  @Get('action-plans')
  plans(@CurrentUser() user: AuthUser) {
    return this.service.listActionPlans(user);
  }

  @Post('action-plans')
  upsertPlan(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.upsertActionPlan(user, body);
  }

  @Post('action-plans/:id/status')
  planStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.service.transitionActionPlan(user, id, body.status);
  }

  @Get('milestones')
  milestones(@CurrentUser() user: AuthUser) {
    return this.service.listMilestoneRules(user);
  }

  @Post('milestones')
  upsertMilestone(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.upsertMilestoneRule(user, body);
  }

  @Post('milestones/run')
  runMilestones(@CurrentUser() user: AuthUser) {
    return this.service.runMilestones(user);
  }

  @Get('my')
  my(@CurrentUser() user: AuthUser) {
    return this.service.myEngagement(user);
  }
}
