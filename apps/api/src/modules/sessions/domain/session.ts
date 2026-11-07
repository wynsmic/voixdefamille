import type { ChapterStatus, InterviewMode, SessionStatus } from '../../projects/domain/project';

export type Speaker = 'STORYTELLER' | 'INTERVIEWER';
export type TranscriptStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

/** One weekly interview, as listed on the project timeline. */
export interface SessionSummary {
  id: string;
  projectId: string;
  sequence: number;
  theme: string | null;
  scheduledAt: string;
  status: SessionStatus;
  mode: InterviewMode;
  startedAt: string | null;
  endedAt: string | null;
  interviewer: { id: string; firstname: string; lastname: string } | null;
  transcriptStatus: TranscriptStatus | null;
  chapter: { id: string; title: string; status: ChapterStatus } | null;
}

export interface TranscriptSegmentView {
  speaker: Speaker;
  startMs: number;
  endMs: number;
  text: string;
}

export interface SessionDetail extends SessionSummary {
  recordings: { speaker: Speaker; durationSec: number | null }[];
  transcript: {
    status: TranscriptStatus;
    language: string;
    segments: TranscriptSegmentView[];
  } | null;
}

export interface SessionRepository {
  listByProject(projectId: string): Promise<SessionSummary[]>;
  findById(sessionId: string): Promise<SessionDetail | null>;
}

export const SESSION_REPOSITORY = Symbol('SessionRepository');
