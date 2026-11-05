import type { ProjectRole } from './project';
import { ProjectAccessPolicy as P } from './project-access.policy';

const roles: (ProjectRole | null)[] = ['OWNER', 'MEMBER', 'VIEWER', 'INTERVIEWEE', null];

describe('ProjectAccessPolicy', () => {
  it.each(roles)('canView(%s)', (role) => {
    expect(P.canView(role)).toBe(role !== null);
  });

  it.each(roles)('canEdit(%s)', (role) => {
    expect(P.canEdit(role)).toBe(role === 'OWNER' || role === 'MEMBER');
  });

  it.each(roles)('canDelete(%s)', (role) => {
    expect(P.canDelete(role)).toBe(role === 'OWNER');
  });
});
