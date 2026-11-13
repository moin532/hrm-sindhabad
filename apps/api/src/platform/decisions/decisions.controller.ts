import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { DecisionsService } from './decisions.service';

@Controller('decisions')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DecisionsController {
  constructor(private readonly decisions: DecisionsService) {}

  @Get('types')
  types() {
    return this.decisions.types();
  }

  @Get('me')
  my(@CurrentUser() user: AuthUser) {
    return this.decisions.myDecisions(user);
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.decisions.list(user, { type, status, employeeId });
  }

  /** Live compensation for Change Salary wizard (per selected employee). */
  @Get('employees/:employeeId/compensation')
  employeeCompensation(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
  ) {
    return this.decisions.employeeCompensation(user, employeeId);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.decisions.get(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.decisions.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.decisions.update(user, id, body);
  }

  @Post(':id/submit')
  submit(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.decisions.submit(user, id);
  }

  @Post(':id/act')
  act(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: 'APPROVE' | 'REJECT' | 'ADVANCE'; note?: string },
  ) {
    return this.decisions.act(user, id, body);
  }

  @Post(':id/comments')
  comment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { body?: string },
  ) {
    return this.decisions.addComment(user, id, body);
  }

  @Post(':id/files')
  file(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      url?: string;
      mediaId?: string;
      originalName?: string;
      mimeType?: string;
    },
  ) {
    return this.decisions.addFile(user, id, body);
  }
}
