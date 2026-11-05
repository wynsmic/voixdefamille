export interface CallParticipant {
  id: string;
  firstname: string;
  lastname: string;
  email?: string;
  phone?: string;
}

/** Wire format kept identical to the pre-refactor API (web client depends on it). */
export interface CallView {
  id: string;
  projectId: string;
  createdAt: number;
  recordingUrl?: string;
  title?: string;
  summary?: string;
  duration?: number;
  status?: string;
  creator: CallParticipant;
  from?: CallParticipant;
  to?: CallParticipant;
  transcription: { status: string; text?: string; summary?: string } | null;
}

export interface CallRepository {
  listByProject(projectId: string): Promise<CallView[]>;
  findById(callId: string): Promise<CallView | null>;
}

export const CALL_REPOSITORY = Symbol('CallRepository');
