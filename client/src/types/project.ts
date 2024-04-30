import { Call } from "./call";
import { User } from "./user";

export interface Project {
  id: string;
  name: string;
  createdAt?: number;
  updatedAt?: number;
  deletedAt?: number;
  who: User;

  total_record_time: number;
  hasBeenReviewed: number;
  hasBeenIssued: number;
  hasBeenSent: number;
}

