import type { ProjectRole } from './project';

/**
 * Who may do what on a project. Pure functions: the single place to change
 * permissions, exhaustively unit-tested.
 */
export const ProjectAccessPolicy = {
  canView: (role: ProjectRole | null): boolean => role !== null,
  canEdit: (role: ProjectRole | null): boolean => role === 'OWNER' || role === 'MEMBER',
  canDelete: (role: ProjectRole | null): boolean => role === 'OWNER',
} as const;
