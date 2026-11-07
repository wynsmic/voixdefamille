export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER';
export type ProjectTier = 'BASIQUE' | 'RACONTE' | 'INTROSPECTION';
export type ProjectStatus =
  'DRAFT' | 'AWAITING_PAYMENT' | 'ACTIVE' | 'EDITING' | 'PRINTING' | 'DELIVERED' | 'CANCELLED';
export type InterviewMode = 'RELATIVE' | 'AI';
export type GlossaryKind = 'PERSON' | 'PLACE' | 'OTHER';
export type SessionStatus =
  'SCHEDULED' | 'CALLING' | 'IN_PROGRESS' | 'COMPLETED' | 'MISSED' | 'FAILED' | 'CANCELLED';
export type ChapterStatus = 'DRAFT' | 'AWAITING_APPROVAL' | 'APPROVED' | 'CHANGES_REQUESTED';

/** Weekly appointment: ISO weekday (1 = Monday … 7 = Sunday) and local time "HH:MM". */
export interface WeeklySlot {
  weekday: number;
  time: string;
  timezone: string;
}

export interface StorytellerInput {
  firstname: string;
  lastname: string;
  /** E.164 */
  phone: string;
}

export interface GlossaryTermInput {
  term: string;
  kind: GlossaryKind;
  note?: string;
}

export interface ProjectMemberView {
  id: string;
  role: ProjectRole;
  invitationStatus: string;
  joinedAt: string;
  user: { id: string; firstname: string; lastname: string; phone: string | null };
}

export interface ProjectView {
  id: string;
  title: string;
  status: ProjectStatus;
  tier: ProjectTier;
  interviewMode: InterviewMode;
  createdAt: string;
  storyteller: (Omit<StorytellerInput, 'phone'> & { id: string; phone: string | null }) | null;
  slot: WeeklySlot | null;
  sessionsPlanned: number;
  members: ProjectMemberView[];
  glossary: (GlossaryTermInput & { id: string })[];
  sessions: { id: string; sequence: number; scheduledAt: string; status: SessionStatus }[];
  chapters: { id: string; position: number; title: string; status: ChapterStatus }[];
}

export interface NewProject {
  title: string;
  ownerUserId: string;
  tier: ProjectTier;
  storyteller: StorytellerInput;
  slot?: WeeklySlot;
  sessionsPlanned: number;
  glossary: GlossaryTermInput[];
}

export interface ProjectRepository {
  create(input: NewProject): Promise<ProjectView>;
  listForUser(userId: string): Promise<ProjectView[]>;
  findById(projectId: string): Promise<ProjectView | null>;
  /** Role of the user in the project, or null when not a member (or project missing). */
  findRole(projectId: string, userId: string): Promise<ProjectRole | null>;
  rename(projectId: string, title: string): Promise<ProjectView>;
  replaceGlossary(projectId: string, terms: GlossaryTermInput[]): Promise<ProjectView>;
  /** Why the project must not be deleted (recordings or a payment exist), or null. */
  deletionBlocker(projectId: string): Promise<DeletionBlocker | null>;
  /** Deletes the project (members, glossary, sessions cascade) and its storyteller if orphaned. */
  delete(projectId: string): Promise<void>;
}

export type DeletionBlocker = 'RECORDED_SESSIONS' | 'ORDER';

export const PROJECT_REPOSITORY = Symbol('ProjectRepository');

/** Interviews included in each tier (≈20 min each; see docs/mvp-roadmap.html). */
export const SESSIONS_PER_TIER: Record<ProjectTier, number> = {
  BASIQUE: 6,
  RACONTE: 12,
  INTROSPECTION: 24,
};
