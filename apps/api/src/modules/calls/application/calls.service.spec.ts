import { NotFoundError } from '../../../shared/domain/errors';
import type { ProjectsService } from '../../projects/application/projects.service';
import type { CallRepository, CallView } from '../domain/call';
import { CallsService } from './calls.service';

const call = (id: string, projectId: string): CallView => ({
  id,
  projectId,
  createdAt: 0,
  creator: { id: 'u1', firstname: 'A', lastname: 'B' },
  transcription: null,
});

describe('CallsService', () => {
  const repo: CallRepository = {
    listByProject: async (projectId) => [call('c1', projectId)],
    findById: async (id) => (id === 'c1' ? call('c1', 'p1') : null),
  };
  // Membership: only `alice` belongs to p1.
  const projects = {
    assertCanView: async (userId: string, projectId: string) => {
      if (!(userId === 'alice' && projectId === 'p1')) throw new NotFoundError('nope');
    },
  } as unknown as ProjectsService;
  const service = new CallsService(repo, projects);

  it('returns calls of a project the user belongs to', async () => {
    await expect(service.listForProject('alice', 'p1')).resolves.toHaveLength(1);
    await expect(service.get('alice', 'c1')).resolves.toMatchObject({
      id: 'c1',
    });
  });

  it('denies other users with NotFound, indistinguishable from a missing call', async () => {
    await expect(service.listForProject('mallory', 'p1')).rejects.toBeInstanceOf(NotFoundError);
    const denied = await service.get('mallory', 'c1').catch((e: Error) => e.message);
    const missing = await service.get('alice', 'nope').catch((e: Error) => e.message);
    expect(denied).toBe('Call c1 not found');
    expect(missing).toBe('Call nope not found');
  });
});
