import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health', () => {
    it('returns electi health payload', () => {
      const health = appController.health() as {
        status: string;
        service: string;
      };
      expect(health.status).toBe('ok');
      expect(health.service).toBe('electi-api');
    });
  });
});
