export const qk = {
  user: {
    all: ['user'] as const,
    me: () => [...qk.user.all, 'me'] as const,
  },
  group: {
    all: ['group'] as const,
    list: () => [...qk.group.all, 'list'] as const,
    role: (groupId: string, userId: string) =>
      [...qk.group.all, groupId, 'role', userId] as const,
  },
};
