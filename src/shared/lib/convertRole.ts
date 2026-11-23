import type { MemberRole } from 'shared/api/database.types';

export const convertRole = (role: MemberRole) => {
  const roleLabels: Record<MemberRole, string> = {
    owner: 'Владелец',
    admin: 'Админ',
    captain: 'Капитан',
    player: 'Игрок',
  };

  return roleLabels[role];
};
