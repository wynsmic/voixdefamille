import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/domain/errors';
import {
  type GlossaryTermInput,
  PROJECT_REPOSITORY,
  type ProjectRepository,
  type ProjectTier,
  type ProjectView,
  SESSIONS_PER_TIER,
  type StorytellerInput,
  type WeeklySlot,
} from '../domain/project';
import { ProjectAccessPolicy } from '../domain/project-access.policy';
import { assertValidSlot } from '../domain/session-planner';

export interface CreateProjectCommand {
  title: string;
  ownerUserId: string;
  tier: ProjectTier;
  storyteller: StorytellerInput;
  slot?: WeeklySlot;
  glossary?: GlossaryTermInput[];
}

const DELETION_BLOCKED = {
  RECORDED_SESSIONS: 'Project has recorded sessions and cannot be deleted',
  ORDER: 'Project has an order and cannot be deleted',
} as const;

@Injectable()
export class ProjectsService {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async create(cmd: CreateProjectCommand): Promise<ProjectView> {
    if (cmd.slot) assertValidSlot(cmd.slot);
    return this.projects.create({
      ...cmd,
      sessionsPlanned: SESSIONS_PER_TIER[cmd.tier],
      glossary: dedupeGlossary(cmd.glossary ?? []),
    });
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
    await this.assertCanEdit(userId, projectId);
    return this.projects.rename(projectId, title);
  }

  async replaceGlossary(
    userId: string,
    projectId: string,
    terms: GlossaryTermInput[],
  ): Promise<ProjectView> {
    await this.assertCanEdit(userId, projectId);
    return this.projects.replaceGlossary(projectId, dedupeGlossary(terms));
  }

  async delete(userId: string, projectId: string): Promise<void> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
    if (!ProjectAccessPolicy.canDelete(role)) throw new ForbiddenError('Only the owner can delete');
    // Recordings are irreplaceable and payments are accounting records:
    // deleting those needs an explicit, audited flow.
    const blocker = await this.projects.deletionBlocker(projectId);
    if (blocker) throw new ConflictError(DELETION_BLOCKED[blocker]);
    await this.projects.delete(projectId);
  }

  /**
   * Used by other modules (sessions). Non-members get NotFound so that
   * project ids cannot be probed.
   */
  async assertCanView(userId: string, projectId: string): Promise<void> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
  }

  private async assertCanEdit(userId: string, projectId: string): Promise<void> {
    const role = await this.projects.findRole(projectId, userId);
    if (!ProjectAccessPolicy.canView(role))
      throw new NotFoundError(`Project ${projectId} not found`);
    if (!ProjectAccessPolicy.canEdit(role))
      throw new ForbiddenError('Only owners and members can edit');
  }
}

/** Trims terms and keeps the first occurrence (case-insensitive), matching the unique index. */
function dedupeGlossary(terms: GlossaryTermInput[]): GlossaryTermInput[] {
  const seen = new Set<string>();
  return terms
    .map((t) => ({ ...t, term: t.term.trim() }))
    .filter((t) => {
      const key = t.term.toLocaleLowerCase('fr');
      if (!t.term || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
