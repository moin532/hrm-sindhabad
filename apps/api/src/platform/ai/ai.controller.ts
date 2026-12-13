import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';

class ChatDto {
  @IsString()
  message!: string;

  @IsOptional()
  @IsString()
  conversationId?: string;

  /** Current web route, so the assistant knows where the user is. */
  @IsOptional()
  @IsString()
  path?: string;
}

@Controller('ai')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  chat(@CurrentUser() user: AuthUser, @Body() dto: ChatDto) {
    return this.ai.chat(user, dto.message, dto.conversationId, { path: dto.path?.slice(0, 200) });
  }

  @Get('status')
  status(@CurrentUser() user: AuthUser, @Query('probe') probe?: string) {
    return this.ai.status(user, probe === '1' || probe === 'true' || probe === 'force', probe === 'force');
  }

  @Get('conversations')
  history(@CurrentUser() user: AuthUser) {
    return this.ai.history(user);
  }

  @Post('messages/:messageId/actions/:actionId/confirm')
  confirm(
    @CurrentUser() user: AuthUser,
    @Param('messageId') messageId: string,
    @Param('actionId') actionId: string,
  ) {
    return this.ai.confirmAction(user, messageId, actionId);
  }

  @Post('messages/:messageId/actions/:actionId/cancel')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('messageId') messageId: string,
    @Param('actionId') actionId: string,
  ) {
    return this.ai.cancelAction(user, messageId, actionId);
  }
}
