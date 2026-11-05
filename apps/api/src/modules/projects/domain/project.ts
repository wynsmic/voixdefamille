export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER' | 'INTERVIEWEE';

export interface ProjectMemberView {
  id: string;
  role: ProjectRole;
  invitationStatus: string;
  joinedAt: string;
  user: {
    id: string;
    firstname: string;
    lastname: string;
    phone: string | null;
  };
}

/** Wire format kept identical to the pre-refactor API (web client depends on it). */
export interface ProjectView {
  id: string;
  title: string;
  createdAt: string;
  members: ProjectMemberView[];
  calls: { id: string; createdAt: string }[];
  chapters: { id: string }[];
}

export interface NewProject {
  title: string;
  ownerUserId: string;
  interviewee: { firstname: string; lastname: string; phone: string };
}

export interface ProjectRepository {
  create(input: NewProject): Promise<ProjectView>;
  listForUser(userId: string): Promise<ProjectView[]>;
  findById(projectId: string): Promise<ProjectView | null>;
  /** Role of the user in the project, or null when not a member (or project missing). */
  findRole(projectId: string, userId: string): Promise<ProjectRole | null>;
  rename(projectId: string, title: string): Promise<ProjectView>;
  countCalls(projectId: string): Promise<number>;
  delete(projectId: string): Promise<void>;
}

export const PROJECT_REPOSITORY = Symbol('ProjectRepository');
