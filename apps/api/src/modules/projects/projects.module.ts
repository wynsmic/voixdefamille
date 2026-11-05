import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ProjectsController } from './adapters/http/projects.controller';
import { PrismaProjectRepository } from './adapters/persistence/prisma-project.repository';
import { ProjectsService } from './application/projects.service';
import { PROJECT_REPOSITORY } from './domain/project';

@Module({
  imports: [IdentityModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, { provide: PROJECT_REPOSITORY, useClass: PrismaProjectRepository }],
  exports: [ProjectsService],
})
export class ProjectsModule {}
