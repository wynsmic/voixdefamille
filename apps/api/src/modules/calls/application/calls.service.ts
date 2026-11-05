import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/errors';
import { ProjectsService } from '../../projects/application/projects.service';
import { CALL_REPOSITORY, type CallRepository, type CallView } from '../domain/call';

@Injectable()
export class CallsService {
  constructor(
    @Inject(CALL_REPOSITORY) private readonly calls: CallRepository,
    private readonly projects: ProjectsService,
  ) {}

  async listForProject(userId: string, projectId: string): Promise<CallView[]> {
    await this.projects.assertCanView(userId, projectId);
    return this.calls.listByProject(projectId);
  }

  async get(userId: string, callId: string): Promise<CallView> {
    const call = await this.calls.findById(callId);
    if (!call) throw new NotFoundError(`Call ${callId} not found`);
    try {
      await this.projects.assertCanView(userId, call.projectId);
    } catch {
      // Same answer as a missing call: do not reveal that the id exists.
      throw new NotFoundError(`Call ${callId} not found`);
    }
    return call;
  }
}
