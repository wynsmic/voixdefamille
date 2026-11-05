import { ProjectMember } from "./Member";

export interface ProjectMetadata {
  id: string;
  title: string;
  createdAt: string; // ISO string
  members: ProjectMember[];
  calls: {
    id: string;
    createdAt: string; // ISO string
  }[];
  chapters: {
    id: string;
  }[];
}
