import { useState } from 'react';

import { useSession } from 'app/providers';

import { AddMatchForm } from 'features/match/add-match';

import { useGroupRole } from 'entities/group';
import { useMatches, useGenerateMatches } from 'entities/match';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { Button, ConfirmModal, Skeleton } from 'shared/ui';

import { MatchCard } from './MatchCard';

// Вспомогательная функция для нарезки массива на части
const chunkArray = <T,>(arr: T[], size: number): T[][] => {
  if (size <= 0) return [arr];
  const chunked: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunked.push(arr.slice(i, i + size));
  }
  return chunked;
};

export const MatchesBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { isAdmin } = useGroupRole(training.group_id, session?.user.id);
  const { data: matches, isLoading } = useMatches(training.id);

  const generateMatches = useGenerateMatches(training.id);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);

  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];
  const activeTeams = allTeams.slice(0, training.team_count);

  const handleGenerate = () => {
    generateMatches.mutate(
      { teams: activeTeams, circles: 4 },
      { onSuccess: () => setIsGenerateModalOpen(false) },
    );
  };

  // Считаем, сколько матчей в одном круге (например, для 3 команд это 3 матча)
  const matchesPerRound = (activeTeams.length * (activeTeams.length - 1)) / 2;

  // Разбиваем все матчи на круги
  const rounds = chunkArray(matches || [], matchesPerRound);

  return (
    <div className="space-y-4 border-t border-slate-800 pt-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-100">Матчи</h2>

        {isAdmin && (
          <Button
            variant="secondary"
            onClick={() => setIsGenerateModalOpen(true)}
            disabled={generateMatches.isPending}
          >
            ⚡️ Сгенерировать 4 круга
          </Button>
        )}
      </div>

      {isAdmin && <AddMatchForm training={training} />}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : matches && matches.length > 0 ? (
        <div className="space-y-8">
          {/* Проходимся по каждому кругу */}
          {rounds.map((roundMatches, roundIndex) => (
            <div key={roundIndex} className="space-y-3">
              {/* Заголовок круга (показываем, если матчей больше, чем на 1 круг) */}
              {rounds.length > 1 && (
                <h3 className="text-md border-b border-slate-800 pb-2 font-semibold text-slate-300">
                  Круг {roundIndex + 1}
                </h3>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {roundMatches.map((match) => {
                  const nameA =
                    (training[
                      `team_${match.team_a.toLowerCase()}_name` as keyof TrainingRow
                    ] as string) || `Команда ${match.team_a}`;
                  const nameB =
                    (training[
                      `team_${match.team_b.toLowerCase()}_name` as keyof TrainingRow
                    ] as string) || `Команда ${match.team_b}`;

                  return (
                    <MatchCard
                      groupId={training.group_id}
                      key={match.id}
                      match={match}
                      isAdmin={isAdmin}
                      teamAName={nameA}
                      teamBName={nameB}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
          На этой тренировке еще не было матчей.
        </div>
      )}

      <ConfirmModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        onConfirm={handleGenerate}
        isLoading={generateMatches.isPending}
        title="Сгенерировать сетку матчей?"
        message={`Будут созданы ${matchesPerRound * 4} матчей (каждая команда сыграет с каждой 4 раза). Вы сможете удалить лишние матчи вручную.`}
        confirmText="Сгенерировать"
        variant="primary"
        error={generateMatches.error?.message}
      />
    </div>
  );
};
