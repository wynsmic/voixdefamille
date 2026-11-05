import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/domain/errors';
import {
  NewProject,
  PROJECT_REPOSITORY,
  type ProjectRepository,
  type ProjectView,
} from '../domain/project';
import { ProjectAccessPolicy } from '../domain/project-access.policy';

@Injectable()
export class ProjectsService {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  create(input: NewProject): Promise<ProjectView> {
    return this.projects.create(input);
  }

  listForUser(userId: string): Promise<ProjectView[]> {
    return this.projects.listForUser(userId);
  }

  async get(userId: string, projectId: string): Promise<ProjectView> {
    await this.assertCanView(userId, projectId);
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError(`Project ${projectId} not found`);
    return project;
  }

  async rename(userId: string, projectId: string, title: string): Promise<ProjectView> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
    if (!ProjectAccessPolicy.canEdit(role))
      throw new ForbiddenError('Only owners and members can edit');
    return this.projects.rename(projectId, title);
  }

  async delete(userId: string, projectId: string): Promise<void> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
    if (!ProjectAccessPolicy.canDelete(role)) throw new ForbiddenError('Only the owner can delete');
    if ((await this.projects.countCalls(projectId)) > 0) {
      // Recordings are irreplaceable: deletion with calls needs an explicit, audited flow.
      throw new ConflictError('Project has recorded calls and cannot be deleted');
    }
    await this.projects.delete(projectId);
  }

  /**
   * Used by other modules (calls, signaling). Non-members get NotFound so that
   * project ids cannot be probed.
   */
  async assertCanView(userId: string, projectId: string): Promise<void> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
  }
}
