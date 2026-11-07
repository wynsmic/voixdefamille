import {
  ConflictError,
  ForbiddenError,
  InvalidError,
  NotFoundError,
} from '../../../shared/domain/errors';
import type {
  DeletionBlocker,
  GlossaryTermInput,
  NewProject,
  ProjectRepository,
  ProjectRole,
  ProjectView,
} from '../domain/project';
import { ProjectsService } from './projects.service';

class InMemoryProjects implements ProjectRepository {
  projects = new Map<string, ProjectView>();
  roles = new Map<string, ProjectRole>(); // `${projectId}:${userId}`
  blockers = new Map<string, DeletionBlocker>();
  created: NewProject[] = [];

  seed(id: string, members: Record<string, ProjectRole>, blocker?: DeletionBlocker) {
    this.projects.set(id, {
      id,
      title: id,
      status: 'DRAFT',
      tier: 'RACONTE',
      interviewMode: 'RELATIVE',
      createdAt: '',
      storyteller: null,
      slot: null,
      sessionsPlanned: 12,
      members: [],
      glossary: [],
      sessions: [],
      chapters: [],
    });
    Object.entries(members).forEach(([u, r]) => this.roles.set(`${id}:${u}`, r));
    if (blocker) this.blockers.set(id, blocker);
  }
  async create(input: NewProject) {
    this.created.push(input);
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
  async replaceGlossary(id: string, terms: GlossaryTermInput[]) {
    const p = { ...this.projects.get(id)!, glossary: terms.map((t, i) => ({ ...t, id: `g${i}` })) };
    this.projects.set(id, p);
    return p;
  }
  async deletionBlocker(id: string) {
    return this.blockers.get(id) ?? null;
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

  it('only the owner can delete, and never a project with recordings or an order', async () => {
    await expect(service.delete('member', 'p1')).rejects.toBeInstanceOf(ForbiddenError);
    repo.seed('p2', { owner: 'OWNER' }, 'RECORDED_SESSIONS');
    repo.seed('p3', { owner: 'OWNER' }, 'ORDER');
    await expect(service.delete('owner', 'p2')).rejects.toBeInstanceOf(ConflictError);
    await expect(service.delete('owner', 'p3')).rejects.toBeInstanceOf(ConflictError);
    await expect(service.delete('owner', 'p1')).resolves.toBeUndefined();
    expect(await repo.findById('p1')).toBeNull();
  });

  it('creates a project sized by tier with a deduplicated glossary', async () => {
    await service.create({
      title: 'La vie de Marcel',
      ownerUserId: 'owner',
      tier: 'INTROSPECTION',
      storyteller: { firstname: 'Marcel', lastname: 'Le Goff', phone: '+33298000000' },
      slot: { weekday: 2, time: '10:00', timezone: 'Europe/Paris' },
      glossary: [
        { term: ' Lorient ', kind: 'PLACE' },
        { term: 'lorient', kind: 'PLACE' },
        { term: '  ', kind: 'OTHER' },
        { term: 'Jeanne', kind: 'PERSON' },
      ],
    });
    expect(repo.created[0]).toMatchObject({
      sessionsPlanned: 24,
      glossary: [
        { term: 'Lorient', kind: 'PLACE' },
        { term: 'Jeanne', kind: 'PERSON' },
      ],
    });
  });

  it('rejects an invalid weekly slot', async () => {
    await expect(
      service.create({
        title: 't',
        ownerUserId: 'owner',
        tier: 'BASIQUE',
        storyteller: { firstname: 'a', lastname: 'b', phone: '+33298000000' },
        slot: { weekday: 2, time: '10:00', timezone: 'Nowhere/Land' },
      }),
    ).rejects.toBeInstanceOf(InvalidError);
  });

  it('only owners and members can edit the glossary; non-members get NotFound', async () => {
    const terms = [{ term: 'Hennebont', kind: 'PLACE' as const }];
    await expect(service.replaceGlossary('member', 'p1', terms)).resolves.toMatchObject({
      glossary: [{ term: 'Hennebont' }],
    });
    await expect(service.replaceGlossary('viewer', 'p1', terms)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(service.replaceGlossary('stranger', 'p1', terms)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('lists only the projects the user belongs to', async () => {
    repo.seed('p4', { someoneElse: 'OWNER' });
    const ids = (await service.listForUser('viewer')).map((p) => p.id);
    expect(ids).toEqual(['p1']);
  });
});
