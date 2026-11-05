export interface User {
  id: string;
  firstname: string;
  lastname: string;
  email?: string;
  phone: string;
}

export interface Call {
  id: string;
  projectId: string;
  createdAt: number;
  recordingUrl?: string;
  title?: string;
  summary?: string;
  duration?: number;
  status?: string;
  creator: User;
  from?: User;
  to?: User;
  transcription: {
    status: string;
    text?: string;
    summary?: string;
  } | null;
}
