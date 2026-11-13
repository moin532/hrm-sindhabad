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
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { RecruitmentService } from './recruitment.service';

@Controller('recruitment')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RecruitmentController {
  constructor(private readonly recruitment: RecruitmentService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.recruitment.dashboard(user);
  }

  @Get('analytics')
  analytics(@CurrentUser() user: AuthUser) {
    return this.recruitment.analytics(user);
  }

  @Get('pipeline')
  pipeline(@CurrentUser() user: AuthUser, @Query('jobId') jobId?: string) {
    return this.recruitment.pipeline(user, jobId);
  }

  // Jobs (Wave 8 — richer than catalog)
  @Get('jobs')
  listJobs(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.recruitment.listJobs(user, status);
  }

  @Get('jobs/:id')
  getJob(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.recruitment.getJob(user, id);
  }

  @Post('jobs')
  createJob(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>) {
    return this.recruitment.createJob(user, body);
  }

  @Patch('jobs/:id')
  updateJob(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.updateJob(user, id, body);
  }

  @Post('jobs/:id/transition')
  transitionJob(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: string; reason?: string },
  ) {
    return this.recruitment.transitionJob(user, id, body.action, body.reason);
  }

  @Delete('jobs/:id')
  deleteJob(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.recruitment.deleteJob(user, id);
  }

  // Candidates
  @Get('candidates')
  listCandidates(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('archived') archived?: string,
    @Query('tag') tag?: string,
  ) {
    return this.recruitment.listCandidates(user, { search, archived, tag });
  }

  @Get('candidates/:id')
  getCandidate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.recruitment.getCandidate(user, id);
  }

  @Post('candidates')
  createCandidate(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.createCandidate(user, body);
  }

  @Patch('candidates/:id')
  updateCandidate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.updateCandidate(user, id, body);
  }

  @Post('candidates/parse-resume')
  parseResume(
    @CurrentUser() user: AuthUser,
    @Body() body: { resumeText: string },
  ) {
    return this.recruitment.parseResumePreview(user, body.resumeText);
  }

  @Post('candidates/:id/documents')
  addDocument(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: { title: string; category: string; fileUrl?: string; notes?: string },
  ) {
    return this.recruitment.addCandidateDocument(user, id, body);
  }

  @Post('candidates/:id/notes')
  addNote(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { body: string },
  ) {
    return this.recruitment.addCandidateNote(user, id, body.body);
  }

  // Applications
  @Post('applications')
  apply(
    @CurrentUser() user: AuthUser,
    @Body() body: { jobId: string; candidateId: string; notes?: string },
  ) {
    return this.recruitment.apply(user, body);
  }

  @Post('applications/:id/transition')
  transitionApplication(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      toStatus: string;
      reason?: string;
      rank?: number;
      recruiterId?: string;
      hiringManagerId?: string;
    },
  ) {
    return this.recruitment.transitionApplication(user, id, body);
  }

  // Interviews
  @Get('interviews')
  listInterviews(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.recruitment.listInterviews(user, from, to);
  }

  @Post('interviews')
  scheduleInterview(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.scheduleInterview(user, body);
  }

  @Post('interviews/:id/evaluate')
  evaluateInterview(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.evaluateInterview(user, id, body);
  }

  @Post('interviews/:id/cancel')
  cancelInterview(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body?: { reason?: string },
  ) {
    return this.recruitment.cancelInterview(user, id, body?.reason);
  }

  // Offers
  @Get('offers')
  listOffers(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.recruitment.listOffers(user, status);
  }

  @Post('offers')
  createOffer(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.recruitment.createOffer(user, body);
  }

  @Post('offers/:id/transition')
  transitionOffer(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: string; note?: string },
  ) {
    return this.recruitment.transitionOffer(user, id, body.action, body.note);
  }

  @Post('hire')
  hire(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      offerId: string;
      employeeNumber?: string;
      firstNameEn?: string;
      lastNameEn?: string;
      email?: string;
      departmentId?: string;
      branchId?: string;
      managerId?: string;
      joiningDate?: string;
    },
  ) {
    return this.recruitment.convertToEmployee(user, body);
  }

  // Onboarding (Wave 8 richer)
  @Get('onboarding/tasks')
  onboardingTasks(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.recruitment.listOnboarding(user, employeeId);
  }

  @Get('onboarding/me')
  myOnboarding(@CurrentUser() user: AuthUser) {
    return this.recruitment.myOnboarding(user);
  }

  @Patch('onboarding/tasks/:id')
  updateOnboardingTask(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status?: string; evidenceUrl?: string; comments?: string },
  ) {
    return this.recruitment.updateOnboardingTask(user, id, body);
  }

  @Get('onboarding/templates')
  listTemplates(@CurrentUser() user: AuthUser) {
    return this.recruitment.listOnboardingTemplates(user);
  }

  @Post('onboarding/templates/ensure-default')
  ensureTemplate(@CurrentUser() user: AuthUser) {
    return this.recruitment.ensureDefaultOnboardingTemplate(user);
  }

  // Probation
  @Get('probation')
  listProbation(@CurrentUser() user: AuthUser) {
    return this.recruitment.listProbation(user);
  }

  @Post('probation/start')
  startProbation(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      probationStartDate?: string;
      probationEndDate?: string;
      probationDays?: number;
      notes?: string;
    },
  ) {
    return this.recruitment.startProbation(user, body);
  }

  @Post('probation/reviews')
  probationReview(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      reviewType?: string;
      rating?: number;
      recommendation?: string;
      decision?: string;
      feedback?: string;
      extensionDays?: number;
    },
  ) {
    return this.recruitment.submitProbationReview(user, body);
  }

  @Post('probation/confirm')
  confirm(
    @CurrentUser() user: AuthUser,
    @Body() body: { employeeId: string; notes?: string; letterUrl?: string },
  ) {
    return this.recruitment.confirmEmployee(user, body);
  }

  @Post('probation/extend')
  extend(
    @CurrentUser() user: AuthUser,
    @Body() body: { employeeId: string; extensionDays: number; reason?: string },
  ) {
    return this.recruitment.extendProbation(user, body);
  }
}
