import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { MatchInsert, MatchTeam } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';

import { createMatchesBulk } from '../api/matchApi';

export const useGenerateMatches = (trainingId: string) => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ teams, circles = 4 }: { teams: MatchTeam[]; circles?: number }) => {
      const matches: MatchInsert[] = [];
      const n = teams.length;

      // 1. Создаем все уникальные пары
      const pairs: { teamA: MatchTeam; teamB: MatchTeam }[] = [];
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          pairs.push({ teamA: teams[i], teamB: teams[j] });
        }
      }

      // 2. Генерируем круги
      let orderCounter = 1; // <-- Счетчик для жесткого порядка

      for (let circle = 0; circle < circles; circle++) {
        pairs.forEach((pair) => {
          matches.push({
            training_id: trainingId,
            team_a: pair.teamA,
            team_b: pair.teamB,
            is_published: false,
            mvp_user_id: null,
            round: circle + 1,
            match_order: orderCounter, // <-- Присваиваем порядковый номер
          } as MatchInsert); // Приводим тип, если он еще не обновлен

          orderCounter++;
        });
      }

      return createMatchesBulk(matches);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.match.byTraining(trainingId) });
    },
  });
};
