import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ProjectsModule } from '../projects/projects.module';
import { SessionsController } from './adapters/http/sessions.controller';
import { PrismaSessionRepository } from './adapters/persistence/prisma-session.repository';
import { SessionsService } from './application/sessions.service';
import { SESSION_REPOSITORY } from './domain/session';

@Module({
  imports: [IdentityModule, ProjectsModule],
  controllers: [SessionsController],
  providers: [SessionsService, { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository }],
})
export class SessionsModule {}
