import { User } from './user';

export interface ProjectMember {
  id: string;
  role: 'OWNER' | 'MEMBER' | 'VIEWER' | 'INTERVIEWEE';
  invitationStatus?: string;
  user: User;
}
