export const qk = {
  user: {
    all: ['user'] as const,
    me: () => [...qk.user.all, 'me'] as const,
  },
  group: {
    all: ['group'] as const,
    list: () => [...qk.group.all, 'list'] as const,
    telegramPolls: (groupId: string) => [...qk.group.all, groupId, 'telegram-polls'] as const,
    role: (groupId: string, userId: string) => [...qk.group.all, groupId, 'role', userId] as const,
    stats: (groupId: string, startDate?: string, endDate?: string) =>
      [...qk.group.all, groupId, 'stats', { startDate, endDate }] as const,
  },
  training: {
    all: ['training'] as const,
    byGroup: (groupId: string) => [...qk.training.all, 'group', groupId] as const,
    byId: (id: string) => [...qk.training.all, 'id', id] as const,
  },
  signup: {
    all: ['signup'] as const,
    byTraining: (trainingId: string) => [...qk.signup.all, 'training', trainingId] as const,
  },
  match: {
    all: ['match'] as const,
    byTraining: (trainingId: string) => [...qk.match.all, 'training', trainingId] as const,
    stats: (trainingId: string) => [...qk.match.byTraining(trainingId), 'stats'] as const,
    byMatch: (trainingId: string, matchId: string) =>
      [...qk.match.stats(trainingId), matchId] as const,
  },
};
