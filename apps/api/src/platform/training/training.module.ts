import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module';
import { TrainingService } from './training.service';
import { LearnPublicController, TrainingAdminController } from './training.controller';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') ?? 'electi-dev-secret',
        signOptions: { expiresIn: '12h' },
      }),
    }),
  ],
  controllers: [TrainingAdminController, LearnPublicController],
  providers: [TrainingService],
  exports: [TrainingService],
})
export class TrainingLearnModule {}
