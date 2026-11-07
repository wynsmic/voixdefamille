import { ProjectMember } from './Member';
import { SessionStatus } from './session';

export interface Storyteller {
  id: string;
  firstname: string;
  lastname: string;
  phone: string;
}

export interface ProjectMetadata {
  id: string;
  title: string;
  status: string;
  tier: 'BASIQUE' | 'RACONTE' | 'INTROSPECTION';
  createdAt: string; // ISO string
  storyteller: Storyteller | null;
  sessionsPlanned: number;
  members: ProjectMember[];
  sessions: {
    id: string;
    sequence: number;
    scheduledAt: string; // ISO string
    status: SessionStatus;
  }[];
  chapters: {
    id: string;
    title: string;
    status: string;
  }[];
}
