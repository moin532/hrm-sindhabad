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
import { LearningService } from './learning.service';

@Controller('learning')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.learning.dashboard(user);
  }

  @Get('courses')
  courses(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.learning.listCourses(user, status);
  }

  @Get('courses/:id')
  course(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.getCourse(user, id);
  }

  @Post('courses')
  upsertCourse(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.upsertCourse(user, body);
  }

  @Post('courses/:id/publish')
  publish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.publishCourse(user, id, false);
  }

  @Post('courses/:id/archive')
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.publishCourse(user, id, true);
  }

  @Post('courses/:id/delete')
  deleteDraft(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.deleteDraftCourse(user, id);
  }

  @Post('courses/:id/materials')
  attachMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      mediaId?: string;
      url?: string;
      originalName?: string;
      mimeType?: string;
      title?: string;
    },
  ) {
    return this.learning.attachCourseMaterial(user, id, body);
  }

  @Post('courses/:id/materials/:materialId/remove')
  removeMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('materialId') materialId: string,
  ) {
    return this.learning.removeCourseMaterial(user, id, materialId);
  }

  @Post('notices')
  sendNotice(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      title?: string;
      body?: string;
      scope?: string;
      employeeId?: string;
      courseId?: string;
    },
  ) {
    return this.learning.sendLearningNotice(user, body);
  }

  @Get('paths')
  paths(@CurrentUser() user: AuthUser) {
    return this.learning.listPaths(user);
  }

  @Post('paths')
  upsertPath(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.upsertPath(user, body);
  }

  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.learning.listSessions(user);
  }

  @Post('sessions')
  createSession(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.createSession(user, body);
  }

  @Post('sessions/:id/attendance')
  attendance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { rows: Array<{ employeeId: string; status: string }> },
  ) {
    return this.learning.markAttendance(user, id, body.rows ?? []);
  }

  @Post('sessions/:id/cancel')
  cancelSession(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.cancelSession(user, id);
  }

  @Get('enrollments')
  enrollments(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    return this.learning.listEnrollments(user, status);
  }

  @Post('enrollments')
  request(
    @CurrentUser() user: AuthUser,
    @Body()
    body: { courseId: string; employeeId?: string; sessionId?: string },
  ) {
    return this.learning.requestEnrollment(user, body);
  }

  @Post('enrollments/:id/decide')
  decide(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean; note?: string },
  ) {
    return this.learning.decideEnrollment(user, id, Boolean(body.approve), body.note);
  }

  @Post('enrollments/:id/progress')
  progress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: { progressPct?: number; complete?: boolean; scorePct?: number },
  ) {
    return this.learning.progressEnrollment(user, id, body);
  }

  @Get('assessments')
  assessments(@CurrentUser() user: AuthUser) {
    return this.learning.listAssessments(user);
  }

  @Post('assessments')
  upsertAssessment(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.upsertAssessment(user, body);
  }

  @Get('assessments/:id/take')
  takeAssessment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.learning.getAssessmentForLearner(user, id);
  }

  @Post('assessments/:id/attempt')
  attempt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      answers: Array<{ questionId: string; keys: string[] }>;
      enrollmentId?: string;
    },
  ) {
    return this.learning.submitAttempt(user, id, body);
  }

  @Get('certificates')
  certificates(@CurrentUser() user: AuthUser) {
    return this.learning.listCertificates(user);
  }

  @Get('mandatory')
  mandatory(@CurrentUser() user: AuthUser) {
    return this.learning.listMandatory(user);
  }

  @Post('mandatory')
  assignMandatory(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.assignMandatory(user, body);
  }

  @Get('budgets')
  budgets(@CurrentUser() user: AuthUser) {
    return this.learning.listBudgets(user);
  }

  @Post('budgets')
  upsertBudget(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.learning.upsertBudget(user, body);
  }

  @Get('gaps')
  gapsAlias(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
  ) {
    if (!employeeId) {
      return { gaps: [], recommendations: [], note: 'Pass employeeId query' };
    }
    return this.learning.recommendFromGaps(user, employeeId);
  }

  @Get('recommendations/:employeeId')
  recommendations(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
  ) {
    return this.learning.recommendFromGaps(user, employeeId);
  }

  @Post('recommendations/assign')
  assignFromGaps(
    @CurrentUser() user: AuthUser,
    @Body() body: { employeeId: string; createDevelopmentPlan?: boolean },
  ) {
    return this.learning.assignFromGaps(user, body);
  }

  @Get('me')
  myLearning(@CurrentUser() user: AuthUser) {
    return this.learning.myLearning(user);
  }
}
