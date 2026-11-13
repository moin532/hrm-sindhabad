import { Module } from '@nestjs/common';
import { PerformanceController } from './performance.controller';
import { PerformanceMgmtService } from './performance.service';

@Module({
  controllers: [PerformanceController],
  providers: [PerformanceMgmtService],
  exports: [PerformanceMgmtService],
})
export class PerformanceMgmtModule {}
