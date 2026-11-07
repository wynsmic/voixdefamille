import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/errors';
import { ProjectsService } from '../../projects/application/projects.service';
import {
  SESSION_REPOSITORY,
  type SessionDetail,
  type SessionRepository,
  type SessionSummary,
} from '../domain/session';

@Injectable()
export class SessionsService {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    private readonly projects: ProjectsService,
  ) {}

  async listForProject(userId: string, projectId: string): Promise<SessionSummary[]> {
    await this.projects.assertCanView(userId, projectId);
    return this.sessions.listByProject(projectId);
  }

  async get(userId: string, sessionId: string): Promise<SessionDetail> {
    const session = await this.sessions.findById(sessionId);
    if (!session) throw new NotFoundError(`Session ${sessionId} not found`);
    try {
      await this.projects.assertCanView(userId, session.projectId);
    } catch (error) {
      // Same answer as a missing session: do not reveal that the id exists.
      if (error instanceof NotFoundError) throw new NotFoundError(`Session ${sessionId} not found`);
      throw error;
    }
    return session;
  }
}
