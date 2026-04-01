import { UserJoinedBy, UserJoiningStatus } from '@/lib/api-client';

export function formatJoinedBy(joinedBy?: UserJoinedBy | null): string {
  switch (joinedBy) {
    case UserJoinedBy.INVITATION:
      return 'Invitation';
    case UserJoinedBy.SELF_SIGNUP:
      return 'Signup';
    default:
      return 'Unknown';
  }
}

export function formatInvitationStatus(
  joinedBy?: UserJoinedBy | null,
  joiningStatus?: UserJoiningStatus | null
): string {
  if (joinedBy === UserJoinedBy.SELF_SIGNUP) {
    return '–';
  }

  switch (joiningStatus) {
    case UserJoiningStatus.INVITATION_ACCEPTED:
      return 'Accepted';
    case UserJoiningStatus.INVITATION_SENT:
      return 'Sent';
    default:
      return 'N/A';
  }
}
