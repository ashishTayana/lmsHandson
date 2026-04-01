// Local type definitions for frontend - no backend dependencies

export enum UserRole {
  LEARNER = 'learner',
  INSTRUCTOR = 'instructor',
  ADMIN = 'admin',
  ASSESSOR = 'assessor'
}

export enum UserJoinedBy {
  INVITATION = 'invitation',
  SELF_SIGNUP = 'self_signup'
}

export enum UserJoiningStatus {
  INVITATION_SENT = 'invitation_sent',
  INVITATION_ACCEPTED = 'invitation_accepted'
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string | null;
  avatarUrl?: string | null;
  joinedBy: UserJoinedBy;
  joiningStatus?: UserJoiningStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
  refreshToken?: string;
}
