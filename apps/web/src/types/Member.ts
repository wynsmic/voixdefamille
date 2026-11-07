import { User } from './user';

export interface ProjectMember {
  id: string;
  role: 'OWNER' | 'MEMBER' | 'VIEWER';
  invitationStatus?: string;
  user: User;
}
