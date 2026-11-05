import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/domain/errors';
import type { NewProject, ProjectRepository, ProjectRole, ProjectView } from '../domain/project';
import { ProjectsService } from './projects.service';

class InMemoryProjects implements ProjectRepository {
  projects = new Map<string, ProjectView>();
  roles = new Map<string, ProjectRole>(); // `${projectId}:${userId}`
  calls = new Map<string, number>();

  seed(id: string, members: Record<string, ProjectRole>, calls = 0) {
    this.projects.set(id, {
      id,
      title: id,
      createdAt: '',
      members: [],
      calls: [],
      chapters: [],
    });
    Object.entries(members).forEach(([u, r]) => this.roles.set(`${id}:${u}`, r));
    this.calls.set(id, calls);
  }
  async create(input: NewProject) {
    const id = `p${this.projects.size + 1}`;
    this.seed(id, { [input.ownerUserId]: 'OWNER' });
    return this.projects.get(id)!;
  }
  async listForUser(userId: string) {
    return [...this.projects.values()].filter((p) => this.roles.has(`${p.id}:${userId}`));
  }
  async findById(id: string) {
    return this.projects.get(id) ?? null;
  }
  async findRole(projectId: string, userId: string) {
    return this.roles.get(`${projectId}:${userId}`) ?? null;
  }
  async rename(id: string, title: string) {
    const p = { ...this.projects.get(id)!, title };
    this.projects.set(id, p);
    return p;
  }
  async countCalls(id: string) {
    return this.calls.get(id) ?? 0;
  }
  async delete(id: string) {
    this.projects.delete(id);
  }
}

describe('ProjectsService', () => {
  let repo: InMemoryProjects;
  let service: ProjectsService;

  beforeEach(() => {
    repo = new InMemoryProjects();
    repo.seed('p1', { owner: 'OWNER', member: 'MEMBER', viewer: 'VIEWER' });
    service = new ProjectsService(repo);
  });

  it('lets members read their project', async () => {
    await expect(service.get('viewer', 'p1')).resolves.toMatchObject({
      id: 'p1',
    });
  });

  it('hides projects from non-members with NotFound (no IDOR, no existence leak)', async () => {
    await expect(service.get('stranger', 'p1')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.rename('stranger', 'p1', 'x')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.delete('stranger', 'p1')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('only owners and members can rename', async () => {
    await expect(service.rename('member', 'p1', 'New')).resolves.toMatchObject({
      title: 'New',
    });
    await expect(service.rename('viewer', 'p1', 'No')).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('only the owner can delete, and never a project with recorded calls', async () => {
    await expect(service.delete('member', 'p1')).rejects.toBeInstanceOf(ForbiddenError);
    repo.seed('p2', { owner: 'OWNER' }, 3);
    await expect(service.delete('owner', 'p2')).rejects.toBeInstanceOf(ConflictError);
    await expect(service.delete('owner', 'p1')).resolves.toBeUndefined();
    expect(await repo.findById('p1')).toBeNull();
  });

  it('lists only the projects the user belongs to', async () => {
    repo.seed('p3', { someoneElse: 'OWNER' });
    const ids = (await service.listForUser('viewer')).map((p) => p.id);
    expect(ids).toEqual(['p1']);
  });
});
