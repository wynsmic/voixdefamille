export interface ProjectMember {
  id: string;
  role: string;
  invitationStatus: string;
  joinedAt: string; // ISO string
  user: {
    id: string;
    firstname: string;
    lastname: string;
    phone: string;
  };
}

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
