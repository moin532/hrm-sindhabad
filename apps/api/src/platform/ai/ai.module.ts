import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiToolsService } from './ai-tools.service';
import { AiController } from './ai.controller';
import { AuthModule } from '../../auth/auth.module';
import { EmployeesModule } from '../../employees/employees.module';
import { LeaveModule } from '../leave/leave.module';
import { CatalogModule } from '../catalog/catalog.module';
import { AnalyticsModule } from '../analytics/analytics.module';

@Module({
  imports: [AuthModule, EmployeesModule, LeaveModule, CatalogModule, AnalyticsModule],
  controllers: [AiController],
  providers: [AiService, AiToolsService],
})
export class AiModule {}
