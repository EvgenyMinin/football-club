import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { MatchInsert, MatchTeam } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { createMatchesBulk } from '../api/matchApi';

export const useGenerateMatches = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ teams, circles = 4 }: { teams: MatchTeam[]; circles?: number }) => {
      const matches: MatchInsert[] = [];

      // Генерируем матчи по кругам
      for (let circle = 0; circle < circles; circle++) {
        for (let i = 0; i < teams.length; i++) {
          for (let j = i + 1; j < teams.length; j++) {
            matches.push({
              training_id: trainingId,
              team_a: teams[i],
              team_b: teams[j],
              is_published: false,
              mvp_user_id: null,
            });
          }
        }
      }

      return createMatchesBulk(matches);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
