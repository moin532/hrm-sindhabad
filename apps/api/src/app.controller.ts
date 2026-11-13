import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  root(@Res() res: Response) {
    return res.status(200).json({
      service: 'electi-api',
      product: 'ELECTI',
      message:
        'Open the ELECTI web app at http://127.0.0.1:3002 — API routes live under /api',
      health: '/api/health',
      web: 'http://127.0.0.1:3002',
    });
  }

  @Public()
  @Get('health')
  health() {
    return this.appService.health();
  }
}
