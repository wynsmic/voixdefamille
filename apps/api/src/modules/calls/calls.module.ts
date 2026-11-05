import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ProjectsModule } from '../projects/projects.module';
import { CallsController } from './adapters/http/calls.controller';
import { PrismaCallRepository } from './adapters/persistence/prisma-call.repository';
import { CallsService } from './application/calls.service';
import { CALL_REPOSITORY } from './domain/call';

@Module({
  imports: [IdentityModule, ProjectsModule],
  controllers: [CallsController],
  providers: [CallsService, { provide: CALL_REPOSITORY, useClass: PrismaCallRepository }],
})
export class CallsModule {}
