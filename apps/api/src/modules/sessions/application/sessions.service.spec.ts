import { NotFoundError } from '../../../shared/domain/errors';
import type { ProjectsService } from '../../projects/application/projects.service';
import type { SessionDetail, SessionRepository } from '../domain/session';
import { SessionsService } from './sessions.service';

const session = (id: string, projectId: string): SessionDetail => ({
  id,
  projectId,
  sequence: 1,
  theme: null,
  scheduledAt: '2026-11-10T09:00:00.000Z',
  status: 'SCHEDULED',
  mode: 'RELATIVE',
  startedAt: null,
  endedAt: null,
  interviewer: null,
  transcriptStatus: null,
  chapter: null,
  recordings: [],
  transcript: null,
});

describe('SessionsService', () => {
  const repo: SessionRepository = {
    listByProject: async (projectId) => [session('s1', projectId)],
    findById: async (id) => (id === 's1' ? session('s1', 'p1') : null),
  };
  // Membership: only `alice` belongs to p1.
  const projects = {
    assertCanView: async (userId: string, projectId: string) => {
      if (!(userId === 'alice' && projectId === 'p1')) throw new NotFoundError('nope');
    },
  } as unknown as ProjectsService;
  const service = new SessionsService(repo, projects);

  it('returns sessions of a project the user belongs to', async () => {
    await expect(service.listForProject('alice', 'p1')).resolves.toHaveLength(1);
    await expect(service.get('alice', 's1')).resolves.toMatchObject({ id: 's1' });
  });

  it('denies other users with NotFound, indistinguishable from a missing session', async () => {
    await expect(service.listForProject('mallory', 'p1')).rejects.toBeInstanceOf(NotFoundError);
    const denied = await service.get('mallory', 's1').catch((e: Error) => e.message);
    const missing = await service.get('alice', 'nope').catch((e: Error) => e.message);
    expect(denied).toBe('Session s1 not found');
    expect(missing).toBe('Session nope not found');
  });

  it('does not mask infrastructure errors as NotFound', async () => {
    const failing = {
      assertCanView: async () => {
        throw new Error('db down');
      },
    } as unknown as ProjectsService;
    await expect(new SessionsService(repo, failing).get('alice', 's1')).rejects.toThrow('db down');
  });
});
