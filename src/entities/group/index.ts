// Модели (Хуки)
export { useGroups } from './model/useGroups';
export { useGroupRole } from './model/useGroupRole';
export type { GroupRoleInfo } from './model/useGroupRole';

export { useGroupMembers, useUpdateMemberRole } from './model/useGroupMembers';

export { useGroupPlayers, useCreatePlayer } from './model/useGroupPlayers';
export { useUpdatePlayerName } from './model/useUpdatePlayer';
export { useRemovePlayer } from './model/useRemovePlayer';
export { useMergeProfiles } from './model/useMergeProfiles';
export { useDonateClicks } from './model/useDonateClicks';

// API функции
export {
  fetchGroups,
  fetchGroupRole,
  fetchGroupMembers,
  updateMemberRole,
  fetchGroupPlayers,
  createPlayer,
  updatePlayerName,
} from './api/groupApi';
export { updateProfileName } from './api/updateProfileName';
export { uploadAvatar } from './api/uploadAvatarApi';

// Типы
export type { GroupSummary } from './api/groupApi';
export type { GroupMemberWithProfile } from './api/groupApi';
export type { GroupPlayerWithRole } from './api/groupApi';
