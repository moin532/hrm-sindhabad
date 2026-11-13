import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { TrainingService } from './training.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('training/programs')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TrainingAdminController {
  constructor(private readonly training: TrainingService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.training.listPrograms(user);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.training.getProgram(user, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.training.createProgram(user, body);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.training.updateProgram(user, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.training.deleteProgram(user, id);
  }

  @Post(':id/access')
  issueAccess(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { email: string; fullName?: string; expiresInDays?: number },
  ) {
    return this.training.createLearnerAccess(user, id, body);
  }
}

@Controller('learn')
@Public()
export class LearnPublicController {
  constructor(private readonly training: TrainingService) {}

  @Get('files/:fileName')
  async file(
    @Param('fileName') fileName: string,
    @Headers('authorization') authorization: string | undefined,
    @Query('token') queryToken: string | undefined,
    @Res() res: Response,
  ) {
    const full = await this.training.resolveAuthorizedFilePath(
      fileName,
      authorization,
      queryToken,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    createReadStream(full).pipe(res);
  }

  @Get(':slug')
  meta(@Param('slug') slug: string) {
    return this.training.publicProgramMeta(slug);
  }

  @Post(':slug/login')
  login(
    @Param('slug') slug: string,
    @Body() body: { email: string; password: string },
  ) {
    return this.training.learnerLogin(slug, body.email, body.password);
  }

  @Get(':slug/me')
  me(@Headers('x-learn-token') token: string) {
    return this.training.learnerState(token, true);
  }

  @Post(':slug/complete-module')
  complete(
    @Headers('x-learn-token') token: string,
    @Body() body: { sortOrder: number },
  ) {
    return this.training.completeModule(token, Number(body.sortOrder));
  }

  @Post(':slug/quiz')
  quiz(
    @Headers('x-learn-token') token: string,
    @Body() body: { answers: Array<{ questionId: string; answer: string }> },
  ) {
    return this.training.submitQuiz(token, body.answers ?? []);
  }
}
