import { StatusEnum } from "../features/projects/projects-list/ProjectListTypes";
import { User } from "./user";

export interface Call {
  createdAt: number;
  updatedAt?: number;
  deletedAt?: number;
  dialId?: string; // the mobile conversation id
  duration?: number;
  from: User;
  id: string;
  projectId: string;
  recordPath?: string;
  transcription: { status: StatusEnum; text?: string } | null;
  status?: CallStatus;
  summary?: string;
  title?: string;
  to: User;
}

export enum CallStatus {
  CREATED = "CREATED",
  ATTEMPTED = "ATTEMPTED",
  ENDED = "ENDED",
  TRANSCRIPTED = "TRANSCRIPTED",
}
