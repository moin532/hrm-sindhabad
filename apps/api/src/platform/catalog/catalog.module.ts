import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CatalogController } from './catalog.controller';
import { AuthModule } from '../../auth/auth.module';
import { WorkflowsModule } from '../workflows/workflows.module';

@Module({
  imports: [AuthModule, WorkflowsModule],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
