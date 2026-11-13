import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { CompaniesModule } from './companies/companies.module';
import { OrganizationModule } from './organization/organization.module';
import { EmployeesModule } from './employees/employees.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { LeaveModule } from './platform/leave/leave.module';
import { PayrollModule } from './platform/payroll/payroll.module';
import { CatalogModule } from './platform/catalog/catalog.module';
import { AiModule } from './platform/ai/ai.module';
import { TrainingLearnModule } from './platform/training/training.module';
import { MediaModule } from './platform/media/media.module';
import { ServicesModule } from './platform/services/services.module';
import { WorkflowsModule } from './platform/workflows/workflows.module';
import { RecruitmentModule } from './platform/recruitment/recruitment.module';
import { WorkforceModule } from './platform/workforce/workforce.module';
import { PerformanceMgmtModule } from './platform/performance/performance.module';
import { LearningModule } from './platform/learning/learning.module';
import { EngagementModule } from './platform/engagement/engagement.module';
import { AnalyticsModule } from './platform/analytics/analytics.module';
import { DecisionsModule } from './platform/decisions/decisions.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CommonModule,
    AuthModule,
    CompaniesModule,
    OrganizationModule,
    EmployeesModule,
    DashboardModule,
    LeaveModule,
    PayrollModule,
    CatalogModule,
    RecruitmentModule,
    WorkforceModule,
    PerformanceMgmtModule,
    LearningModule,
    EngagementModule,
    AnalyticsModule,
    DecisionsModule,
    AiModule,
    TrainingLearnModule,
    MediaModule,
    ServicesModule,
    WorkflowsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    /** Default-deny: every route requires JWT unless marked @Public(). */
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
