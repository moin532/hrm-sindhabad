import { Global, Module } from '@nestjs/common';
import { WorkflowRuntimeService } from './workflow-runtime.service';

@Global()
@Module({
  providers: [WorkflowRuntimeService],
  exports: [WorkflowRuntimeService],
})
export class WorkflowsModule {}
