// Mirrors apps/api/src/modules/sessions/domain/session.ts
export type SessionStatus =
  'SCHEDULED' | 'CALLING' | 'IN_PROGRESS' | 'COMPLETED' | 'MISSED' | 'FAILED' | 'CANCELLED';
export type Speaker = 'STORYTELLER' | 'INTERVIEWER';

export interface Session {
  id: string;
  projectId: string;
  sequence: number;
  theme: string | null;
  scheduledAt: string;
  status: SessionStatus;
  startedAt: string | null;
  endedAt: string | null;
  interviewer: { id: string; firstname: string; lastname: string } | null;
  transcriptStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | null;
  chapter: { id: string; title: string; status: string } | null;
  /** Only present once the detail has been fetched. */
  transcript?: {
    status: string;
    language: string;
    segments: { speaker: Speaker; startMs: number; endMs: number; text: string }[];
  } | null;
}
