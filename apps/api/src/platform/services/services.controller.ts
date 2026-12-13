import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ServicesService } from './services.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';

class CreateServiceRequestDto {
  @IsString() definitionId!: string;
  @IsOptional() @IsString() employeeId?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() requestedEffectiveAt?: string;
  @IsOptional() @IsString() priority?: string;
  @IsOptional() @IsObject() payload?: Record<string, unknown>;
  @IsOptional() @IsBoolean() submit?: boolean;
}

class UpdateDraftDto {
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() priority?: string;
  @IsOptional() @IsObject() payload?: Record<string, unknown>;
  @IsOptional() @IsString() requestedEffectiveAt?: string;
}

class FulfillmentDto {
  @IsString() kind!: string;
  @IsOptional() @IsObject() payload?: Record<string, unknown>;
}

class TransitionDto {
  @IsString() toStatus!: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsString() assigneeId?: string;
  @IsOptional() @IsString() fulfillmentStatus?: string;
  @IsOptional() @ValidateNested() @Type(() => FulfillmentDto) fulfillment?: FulfillmentDto;
}

class RecordPaymentDto {
  @IsOptional() @Type(() => Number) amount?: number;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() note?: string;
}

class CommentDto {
  @IsString() body!: string;
  @IsOptional() @IsBoolean() isInternal?: boolean;
}

@Controller('services')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get('catalog')
  catalog(@CurrentUser() user: AuthUser) {
    return this.services.catalog(user);
  }

  @Get('admin/definitions')
  adminDefinitions(@CurrentUser() user: AuthUser) {
    return this.services.adminDefinitions(user);
  }

  @Patch('admin/definitions/:id')
  updateDefinition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.services.updateDefinition(user, id, body as never);
  }

  @Post('admin/definitions/:id/reset')
  resetDefinition(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.services.resetDefinition(user, id);
  }

  @Get('overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.services.overview(user);
  }

  @Get('eligibility/:code')
  eligibility(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.services.eligibility(user, code);
  }

  @Get('requests')
  list(
    @CurrentUser() user: AuthUser,
    @Query('mine') mine?: string,
    @Query('status') status?: string,
    @Query('serviceCode') serviceCode?: string,
    @Query('assignedToMe') assignedToMe?: string,
  ) {
    return this.services.listRequests(user, {
      mine,
      status,
      serviceCode,
      assignedToMe,
    });
  }

  @Get('my-queue')
  myQueue(@CurrentUser() user: AuthUser) {
    return this.services.approverQueue(user);
  }

  @Get('approver-queue')
  approverQueue(@CurrentUser() user: AuthUser) {
    return this.services.approverQueue(user);
  }

  @Get('finance-queue')
  financeQueue(@CurrentUser() user: AuthUser) {
    return this.services.financeQueue(user);
  }

  @Get('requests/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.services.getRequest(user, id);
  }

  @Post('requests')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateServiceRequestDto) {
    return this.services.createRequest(user, dto);
  }

  @Patch('requests/:id')
  updateDraft(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateDraftDto,
  ) {
    return this.services.updateDraft(user, id, dto);
  }

  @Post('requests/:id/submit')
  submit(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.services.submit(user, id);
  }

  @Post('requests/:id/withdraw')
  withdraw(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.services.withdraw(user, id);
  }

  @Post('requests/:id/transition')
  transition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: TransitionDto,
  ) {
    return this.services.transition(user, id, dto);
  }

  @Post('requests/:id/payment')
  recordPayment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.services.recordPayment(user, id, dto);
  }

  @Post('requests/:id/escalate')
  escalate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: { reason: string; escalateToUserId?: string },
  ) {
    return this.services.escalate(user, id, dto);
  }

  @Post('requests/:id/attachments')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  addAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.services.addAttachment(user, id, file);
  }

  @Get('requests/:requestId/attachments/:attachmentId/download')
  async downloadAttachment(
    @CurrentUser() user: AuthUser,
    @Param('requestId') requestId: string,
    @Param('attachmentId') attachmentId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { stream, fileName, mimeType } =
      await this.services.downloadAttachmentStream(user, requestId, attachmentId);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(fileName)}"`,
    );
    return new StreamableFile(stream, { type: mimeType });
  }

  @Post('requests/:id/comments')
  comment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CommentDto,
  ) {
    return this.services.addComment(user, id, dto);
  }
}
