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
import { OrganizationService } from './organization.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@Controller('organization')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class OrganizationController {
  constructor(private readonly org: OrganizationService) {}

  @Get('structure')
  structure(@CurrentUser() user: AuthUser) {
    return this.org.structure(user);
  }

  @Get('branches')
  listBranches(@CurrentUser() user: AuthUser) {
    return this.org.listBranches(user);
  }

  @Post('branches')
  createBranch(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertBranch(user, body);
  }

  @Patch('branches/:id')
  updateBranch(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertBranch(user, { ...body, id });
  }

  @Delete('branches/:id')
  deleteBranch(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteBranch(user, id);
  }

  @Get('departments')
  listDepartments(@CurrentUser() user: AuthUser) {
    return this.org.listDepartments(user);
  }

  @Post('departments')
  createDepartment(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertDepartment(user, body);
  }

  @Patch('departments/:id')
  updateDepartment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertDepartment(user, { ...body, id });
  }

  @Delete('departments/:id')
  deleteDepartment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteDepartment(user, id);
  }

  @Get('business-units')
  listBu(@CurrentUser() user: AuthUser) {
    return this.org.listBusinessUnits(user);
  }

  @Post('business-units')
  createBu(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertBusinessUnit(user, body);
  }

  @Patch('business-units/:id')
  updateBu(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertBusinessUnit(user, { ...body, id });
  }

  @Delete('business-units/:id')
  deleteBu(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteBusinessUnit(user, id);
  }

  @Get('teams')
  listTeams(@CurrentUser() user: AuthUser) {
    return this.org.listTeams(user);
  }

  @Post('teams')
  createTeam(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertTeam(user, body);
  }

  @Patch('teams/:id')
  updateTeam(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertTeam(user, { ...body, id });
  }

  @Delete('teams/:id')
  deleteTeam(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteTeam(user, id);
  }

  @Get('job-grades')
  listGrades(@CurrentUser() user: AuthUser) {
    return this.org.listJobGrades(user);
  }

  @Post('job-grades')
  createGrade(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertJobGrade(user, body);
  }

  @Patch('job-grades/:id')
  updateGrade(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertJobGrade(user, { ...body, id });
  }

  @Delete('job-grades/:id')
  deleteGrade(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteJobGrade(user, id);
  }

  @Get('cost-centers')
  listCc(@CurrentUser() user: AuthUser) {
    return this.org.listCostCenters(user);
  }

  @Post('cost-centers')
  createCc(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertCostCenter(user, body);
  }

  @Patch('cost-centers/:id')
  updateCc(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertCostCenter(user, { ...body, id });
  }

  @Delete('cost-centers/:id')
  deleteCc(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deleteCostCenter(user, id);
  }

  @Get('positions')
  listPositions(@CurrentUser() user: AuthUser) {
    return this.org.listPositions(user);
  }

  @Post('positions')
  createPosition(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.upsertPosition(user, body);
  }

  @Patch('positions/:id')
  updatePosition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.org.upsertPosition(user, { ...body, id });
  }

  @Delete('positions/:id')
  deletePosition(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.org.deletePosition(user, id);
  }

  @Get('transfers')
  listTransfers(
    @CurrentUser() user: AuthUser,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.org.listTransfers(user, employeeId);
  }

  @Post('transfers')
  createTransfer(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.org.createTransfer(user, body);
  }

  @Post('transfers/:id/decide')
  decideTransfer(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { approve: boolean },
  ) {
    return this.org.decideTransfer(user, id, Boolean(body.approve));
  }
}
