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
  creator: User;
  transcription: {
    status: string;
    text?: string;
    summary?: string;
  } | null;
}
