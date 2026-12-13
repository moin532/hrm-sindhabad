import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
// Patch already imported — self-service profile uses Patch
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { CatalogService } from './catalog.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('notifications')
  listNotifications(@CurrentUser() user: AuthUser) {
    return this.catalog.listNotifications(user);
  }

  @Post('notifications/send')
  sendHrNotice(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      title?: string;
      body?: string;
      href?: string;
      linkUrl?: string;
      attachmentUrls?: string[];
      scope?: string;
      employeeId?: string;
      channels?: Array<'IN_APP' | 'EMAIL' | 'PUSH'>;
    },
  ) {
    return this.catalog.sendHrNotice(user, body);
  }

  @Post('notifications/read-all')
  markAllNotificationsRead(@CurrentUser() user: AuthUser) {
    return this.catalog.markAllNotificationsRead(user);
  }

  @Post('notifications/:id/read')
  markNotificationRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.markNotificationRead(user, id);
  }

  @Get('analytics/overview')
  analyticsOverview(@CurrentUser() user: AuthUser) {
    return this.catalog.analyticsOverview(user);
  }

  @Get('tickets')
  listTickets(@CurrentUser() user: AuthUser) {
    return this.catalog.listTickets(user);
  }

  @Post('tickets')
  createTicket(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createTicket(user, body);
  }

  @Patch('tickets/:id')
  updateTicket(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateTicket(user, id, body);
  }

  @Delete('tickets/:id')
  deleteTicket(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteTicket(user, id);
  }

  @Get('attendance')
  attendance(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.catalog.attendance(user, from, to);
  }

  @Get('attendance/daily')
  dailyRoster(
    @CurrentUser() user: AuthUser,
    @Query('date') date?: string,
  ) {
    return this.catalog.dailyRoster(user, date);
  }

  @Get('attendance/monthly')
  monthlyRoster(
    @CurrentUser() user: AuthUser,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.catalog.monthlyRoster(user, year, month, employeeId);
  }

  @Post('attendance')
  upsertAttendance(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.upsertAttendance(user, body);
  }

  @Post('attendance/daily/bulk')
  bulkUpsertAttendance(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.bulkUpsertAttendance(user, body);
  }

  @Get('attendance/punches')
  listPunches(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.catalog.listPunches(user, from, to);
  }

  @Post('attendance/punches')
  createPunch(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createPunch(user, body);
  }

  @Get('attendance/overtime')
  overtime(@CurrentUser() user: AuthUser) {
    return this.catalog.overtime(user);
  }

  @Post('attendance/overtime')
  createOvertime(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createOvertime(user, body);
  }

  @Post('attendance/overtime/:id/decide')
  decideOt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.catalog.decideOvertime(user, id, body.approve);
  }

  @Get('attendance/shifts/assignments')
  listShiftAssignments(@CurrentUser() user: AuthUser) {
    return this.catalog.listShiftAssignments(user);
  }

  @Post('attendance/shifts/assignments')
  assignShift(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.assignShift(user, body);
  }

  @Get('attendance/shifts')
  listShifts(@CurrentUser() user: AuthUser) {
    return this.catalog.listShifts(user);
  }

  @Post('attendance/shifts')
  createShift(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createShift(user, body);
  }

  @Patch('attendance/shifts/:id')
  updateShift(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateShift(user, id, body);
  }

  @Delete('attendance/shifts/:id')
  deleteShift(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteShift(user, id);
  }

  @Get('compliance/documents')
  complianceDocs(@CurrentUser() user: AuthUser) {
    return this.catalog.complianceDocs(user);
  }

  @Get('compliance/tasks')
  complianceTasks(@CurrentUser() user: AuthUser) {
    return this.catalog.complianceTasks(user);
  }

  @Post('compliance/tasks/:id/close')
  closeTask(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.closeTask(user, id);
  }

  @Post('compliance/documents/:id/renew')
  renewCompliance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { newExpiresAt: string; fileUrl?: string },
  ) {
    return this.catalog.renewComplianceDocument(user, id, body);
  }

  @Get('compliance/expiring')
  complianceExpiring(
    @CurrentUser() user: AuthUser,
    @Query('withinDays') withinDays?: string,
  ) {
    return this.catalog.complianceExpiring(user, withinDays ? Number(withinDays) : 90);
  }

  @Get('compliance/alerts')
  complianceAlerts(@CurrentUser() user: AuthUser) {
    return this.catalog.complianceAlerts(user);
  }

  @Post('compliance/alerts/scan')
  scanComplianceAlerts(@CurrentUser() user: AuthUser) {
    return this.catalog.scanComplianceAlerts(user);
  }

  @Get('documents/templates')
  templates(@CurrentUser() user: AuthUser) {
    return this.catalog.templates(user);
  }

  @Get('documents')
  documents(@CurrentUser() user: AuthUser) {
    return this.catalog.documents(user);
  }

  @Get('documents/signatories')
  signatories(@CurrentUser() user: AuthUser) {
    return this.catalog.signatories(user);
  }

  @Public()
  @Get('documents/verify/:ref')
  verifyDocument(@Param('ref') ref: string) {
    return this.catalog.verifyDocumentPublic(ref);
  }

  @Get('documents/:id')
  getDocument(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.getDocument(user, id);
  }

  @Post('documents')
  createDocument(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createDocument(user, body);
  }

  @Patch('documents/:id')
  saveDocument(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      bodyHtml: string;
      title?: string;
      employeeId?: string | null;
      mergeSnapshot?: Record<string, unknown>;
    },
  ) {
    return this.catalog.saveDocument(user, id, body.bodyHtml, body.title, {
      employeeId: body.employeeId,
      mergeSnapshot: body.mergeSnapshot,
    });
  }

  @Post('documents/:id/transition')
  transition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.catalog.transitionDocument(user, id, body.status);
  }

  @Post('documents/:id/send')
  sendDocument(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { to?: string; note?: string },
  ) {
    return this.catalog.sendDocumentEmail(user, id, body ?? {});
  }

  @Get('knowledge')
  knowledge(@CurrentUser() user: AuthUser) {
    return this.catalog.knowledge(user);
  }

  @Get('knowledge/search')
  searchKnowledge(@CurrentUser() user: AuthUser, @Query('q') q = '') {
    return this.catalog.searchKnowledge(user, q);
  }

  @Get('knowledge/:id/file')
  async knowledgeFile(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<StreamableFile> {
    const full = await this.catalog.resolveKnowledgeFilePath(user, id);
    return new StreamableFile(createReadStream(full), {
      type: 'application/pdf',
      disposition: `inline; filename="${id}.pdf"`,
    });
  }

  @Get('storage/knowledge/:fileName')
  knowledgeStorageFile(
    @CurrentUser() user: AuthUser,
    @Param('fileName') fileName: string,
  ): StreamableFile {
    const full = this.catalog.resolveKnowledgeStorageFile(user, fileName);
    return new StreamableFile(createReadStream(full), {
      type: 'application/pdf',
      disposition: `inline; filename="${fileName}"`,
    });
  }

  @Post('knowledge/:id/attachments')
  @UseInterceptors(
    FilesInterceptor('files', 20, {
      storage: memoryStorage(),
      limits: { fileSize: 15 * 1024 * 1024, files: 20 },
    }),
  )
  addKnowledgeAttachments(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.catalog.addKnowledgeAttachments(user, id, files);
  }

  @Get('knowledge/:id/attachments/:attachmentId/file')
  async knowledgeAttachmentFile(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
    @Query('download') download?: string,
  ): Promise<StreamableFile> {
    const att = await this.catalog.resolveKnowledgeAttachment(user, id, attachmentId);
    const inlineOk = att.mimeType === 'application/pdf' || att.mimeType.startsWith('image/');
    const disposition = inlineOk && !download ? 'inline' : 'attachment';
    return new StreamableFile(createReadStream(att.path), {
      type: att.mimeType,
      length: att.byteSize,
      disposition: `${disposition}; filename*=UTF-8''${encodeURIComponent(att.fileName)}`,
    });
  }

  @Delete('knowledge/:id/attachments/:attachmentId')
  removeKnowledgeAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    return this.catalog.removeKnowledgeAttachment(user, id, attachmentId);
  }

  @Post('knowledge')
  createKnowledge(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createKnowledge(user, body);
  }

  @Post('knowledge/:id/index')
  indexKnowledge(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.indexKnowledge(user, id);
  }

  @Patch('knowledge/:id')
  updateKnowledge(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateKnowledge(user, id, body);
  }

  @Delete('knowledge/:id')
  deleteKnowledge(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteKnowledge(user, id);
  }

  @Get('workflows')
  workflows(@CurrentUser() user: AuthUser) {
    return this.catalog.workflows(user);
  }

  @Get('workflows/inbox')
  inbox(@CurrentUser() user: AuthUser) {
    return this.catalog.workflowInbox(user);
  }

  @Get('workflows/delegations')
  listDelegations(@CurrentUser() user: AuthUser) {
    return this.catalog.listWorkflowDelegations(user);
  }

  @Post('workflows/delegations')
  createDelegation(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      fromUserId?: string;
      toUserId: string;
      startsAt: string;
      endsAt: string;
      reason?: string;
    },
  ) {
    return this.catalog.createWorkflowDelegation(user, body);
  }

  @Post('workflows/delegations/:id/end')
  endDelegation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.endWorkflowDelegation(user, id);
  }

  @Post('workflows/:id/act')
  act(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: 'APPROVE' | 'REJECT' | 'RETURN'; comment?: string },
  ) {
    return this.catalog.actWorkflow(user, id, body.action, body.comment);
  }

  @Get('settings/notifications/config')
  notificationConfig(@CurrentUser() user: AuthUser) {
    return this.catalog.notificationConfig(user);
  }

  @Post('settings/notifications/retry')
  retryNotifications(
    @CurrentUser() user: AuthUser,
    @Body() body: { limit?: number },
  ) {
    return this.catalog.retryNotifications(user, body?.limit);
  }

  /** Wave 8: job/candidate CRUD moved to RecruitmentModule (`/recruitment/*`). */
  @Post('recruitment/candidates/:id/resume')
  updateCandidateResume(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { resumeText: string },
  ) {
    return this.catalog.updateCandidateResume(user, id, body.resumeText);
  }

  @Post('recruitment/screen')
  screen(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.screenCandidate(user, body);
  }

  @Get('onboarding')
  onboarding(@CurrentUser() user: AuthUser) {
    return this.catalog.onboarding(user);
  }

  @Post('onboarding/:id')
  updateOnboarding(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.catalog.updateOnboarding(user, id, body.status);
  }

  @Get('offboarding')
  offboarding(@CurrentUser() user: AuthUser) {
    return this.catalog.offboarding(user);
  }

  @Post('offboarding')
  createOffboarding(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createOffboarding(user, body);
  }

  @Patch('offboarding/:id')
  updateOffboarding(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateOffboarding(user, id, body);
  }

  @Delete('offboarding/:id')
  deleteOffboarding(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteOffboarding(user, id);
  }

  @Get('assets')
  assets(@CurrentUser() user: AuthUser) {
    return this.catalog.assets(user);
  }

  @Post('assets')
  createAsset(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createAsset(user, body);
  }

  @Patch('assets/:id')
  updateAsset(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateAsset(user, id, body);
  }

  @Delete('assets/:id')
  deleteAsset(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteAsset(user, id);
  }

  @Get('training')
  training(@CurrentUser() user: AuthUser) {
    return this.catalog.training(user);
  }

  @Post('training')
  createTraining(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createTraining(user, body);
  }

  @Patch('training/:id')
  updateTraining(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateTraining(user, id, body);
  }

  @Delete('training/:id')
  deleteTraining(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteTraining(user, id);
  }

  @Get('performance')
  performance(@CurrentUser() user: AuthUser) {
    return this.catalog.performance(user);
  }

  @Post('performance')
  createGoal(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createGoal(user, body);
  }

  @Patch('performance/:id')
  updateGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateGoal(user, id, body);
  }

  @Delete('performance/:id')
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteGoal(user, id);
  }

  @Get('finance/expenses')
  finance(@CurrentUser() user: AuthUser) {
    return this.catalog.finance(user);
  }

  @Post('finance/expenses')
  createExpense(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createExpense(user, body);
  }

  @Patch('finance/expenses/:id')
  updateExpense(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateExpense(user, id, body);
  }

  @Delete('finance/expenses/:id')
  deleteExpense(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteExpense(user, id);
  }

  @Post('finance/expenses/:id/decide')
  decideExpense(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.catalog.decideExpense(user, id, body.approve);
  }

  @Get('employee-relations')
  er(@CurrentUser() user: AuthUser) {
    return this.catalog.employeeRelations(user);
  }

  @Post('employee-relations')
  createCase(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createCase(user, body);
  }

  @Patch('employee-relations/:id')
  updateCase(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateCase(user, id, body);
  }

  @Delete('employee-relations/:id')
  deleteCase(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteCase(user, id);
  }

  @Delete('documents/:id')
  deleteDocument(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteDocument(user, id);
  }

  @Delete('settings/roles/:id')
  deleteRole(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteRole(user, id);
  }

  @Get('self-service')
  selfService(@CurrentUser() user: AuthUser) {
    return this.catalog.selfService(user);
  }

  @Post('self-service/punch')
  selfServicePunch(
    @CurrentUser() user: AuthUser,
    @Body() body: { eventType: string },
  ) {
    return this.catalog.selfServicePunch(user, body);
  }

  @Patch('self-service/profile')
  selfServiceProfile(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      personalEmail?: string;
      phone?: string;
      phoneSecondary?: string;
      whatsapp?: string;
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      region?: string;
      postalCode?: string;
      emergencyName?: string;
      emergencyPhone?: string;
      emergencyRelation?: string;
    },
  ) {
    return this.catalog.selfServiceUpdateProfile(user, body);
  }

  @Get('documents/:id/pdf-meta')
  documentPdfMeta(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.getDocumentPdfMeta(user, id);
  }

  @Get('documents/:id/pdf')
  async documentPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<StreamableFile> {
    const full = await this.catalog.resolveDocumentPdfPath(user, id);
    return new StreamableFile(createReadStream(full), {
      type: 'application/pdf',
      disposition: `inline; filename="${id}.pdf"`,
    });
  }

  @Get('communications/automation-rules')
  listAutomationRules(@CurrentUser() user: AuthUser) {
    return this.catalog.listAutomationRules(user);
  }

  @Post('communications/automation-rules')
  createAutomationRule(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createAutomationRule(user, body);
  }

  @Patch('communications/automation-rules/:id')
  updateAutomationRule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateAutomationRule(user, id, body);
  }

  @Delete('communications/automation-rules/:id')
  deleteAutomationRule(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.deleteAutomationRule(user, id);
  }

  @Get('communications/whatsapp')
  whatsapp(@CurrentUser() user: AuthUser) {
    return this.catalog.whatsapp(user);
  }

  @Public()
  @Get('communications/whatsapp/webhook')
  whatsappWebhookVerify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    const result = this.catalog.verifyWhatsappWebhook({
      'hub.mode': mode,
      'hub.verify_token': verifyToken,
      'hub.challenge': challenge,
    });
    res.status(200).send(result);
  }

  @Public()
  @Post('communications/whatsapp/webhook')
  whatsappWebhook(@Body() body: any) {
    return this.catalog.handleWhatsappWebhook(body);
  }

  @Post('communications/whatsapp/:id/send')
  sendWa(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { body: string },
  ) {
    return this.catalog.sendWhatsapp(user, id, body.body);
  }

  @Get('settings/integrations')
  integrations() {
    return this.catalog.integrationStatus();
  }

  @Get('settings/roles')
  roles(@CurrentUser() user: AuthUser) {
    return this.catalog.roles(user);
  }

  @Get('settings/roles/:id')
  getRole(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.catalog.getRole(user, id);
  }

  @Post('settings/roles')
  createRole(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createRole(user, body);
  }

  @Patch('settings/roles/:id')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateRole(user, id, body);
  }

  @Get('settings/access-members')
  accessMembers(@CurrentUser() user: AuthUser) {
    return this.catalog.listAccessMembers(user);
  }

  @Post('settings/access-members/assign')
  assignRole(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.assignRole(user, body);
  }

  @Post('settings/access-members/:id/revoke')
  revokeAccess(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    return this.catalog.revokeAccess(user, id, body?.notes);
  }

  @Get('settings/audit')
  auditLog(
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
    @Query('entityType') entityType?: string,
  ) {
    return this.catalog.auditLog(user, {
      limit: limit ? Number(limit) : undefined,
      entityType,
    });
  }

  @Get('settings/departments')
  settingsDepartments(@CurrentUser() user: AuthUser) {
    return this.catalog.departmentsForSettings(user);
  }

  @Get('settings/permissions')
  permissions() {
    return this.catalog.permissions();
  }

  @Get('settings/field-customizations')
  listFieldCustomizations(@CurrentUser() user: AuthUser) {
    return this.catalog.listFieldCustomizations(user);
  }

  @Post('settings/field-customizations')
  createFieldCustomization(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.createFieldCustomization(user, body);
  }

  @Patch('settings/field-customizations/:id')
  updateFieldCustomization(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.catalog.updateFieldCustomization(user, id, body);
  }

  @Delete('settings/field-customizations/:id')
  deleteFieldCustomization(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.catalog.deleteFieldCustomization(user, id);
  }

  @Get('settings/theme')
  getTheme(@CurrentUser() user: AuthUser) {
    return this.catalog.getTheme(user);
  }

  @Post('settings/theme')
  saveTheme(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.catalog.saveTheme(user, body);
  }

  @Delete('settings/theme')
  resetTheme(@CurrentUser() user: AuthUser) {
    return this.catalog.resetTheme(user);
  }
}
