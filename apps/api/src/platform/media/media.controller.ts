import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { MediaService } from './media.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { CurrentUser, AuthUser } from '../../common/decorators/current-user.decorator';

@Controller('media')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Query('purpose') purposeQ?: string,
    @Query('ownerType') ownerTypeQ?: string,
    @Query('ownerId') ownerIdQ?: string,
    @Body()
    body?: { purpose?: string; ownerType?: string; ownerId?: string },
  ) {
    return this.media.upload(user, file, {
      purpose: purposeQ || body?.purpose,
      ownerType: ownerTypeQ || body?.ownerType,
      ownerId: ownerIdQ || body?.ownerId,
    });
  }

  @Get(':id/file')
  async file(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { stream, mimeType, originalName, byteSize } =
      await this.media.getFileStream(user, id);
    res.set({
      'Content-Type': mimeType,
      'Content-Length': String(byteSize),
      'Content-Disposition': `inline; filename="${encodeURIComponent(originalName)}"`,
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(stream);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.media.remove(user, id);
  }
}
