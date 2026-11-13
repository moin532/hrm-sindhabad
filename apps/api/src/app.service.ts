import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  health() {
    return {
      status: 'ok',
      service: 'electi-api',
      product: 'ELECTI',
      timestamp: new Date().toISOString(),
    };
  }
}
