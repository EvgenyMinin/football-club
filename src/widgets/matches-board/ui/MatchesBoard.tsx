import { useState } from 'react';

import { useSession } from 'app/providers';

import { AddMatchForm } from 'features/match/add-match';

import { useGroupRole } from 'entities/group';
import { useGenerateMatches, useMatches, useTrainingStats } from 'entities/match';

import type { TeamKey, TrainingRow } from 'shared/api/database.types';
import { isPastDate } from 'shared/lib';
import { Button, ConfirmModal, Skeleton } from 'shared/ui';

import { MatchCard } from './MatchCard';

export const MatchesBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { canManageTeams } = useGroupRole(training.group_id, session?.user.id);
  const { data: matches, isLoading } = useMatches(training.id);

  const generateMatches = useGenerateMatches(training.id);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);

  const { data: stats, isLoading: statsLoading } = useTrainingStats(training.id);

  const isPast = isPastDate(training.date) || training.is_completed;
  const canManageMatches = canManageTeams && !isPast;

  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];
  const activeTeams = allTeams.slice(0, training.team_count);

  const handleGenerate = () => {
    generateMatches.mutate(
      { teams: activeTeams, circles: 4 },
      { onSuccess: () => setIsGenerateModalOpen(false) },
    );
  };

  const roundsMap = new Map<number, typeof matches>();
  if (matches) {
    matches.forEach((match) => {
      const r = match.round || 1;
      if (!roundsMap.has(r)) roundsMap.set(r, []);
      roundsMap.get(r)!.push(match);
    });
  }
  const sortedRounds = Array.from(roundsMap.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold text-slate-100">Матчи</h2>

        {canManageMatches && (
          <Button
            variant="secondary"
            onClick={() => setIsGenerateModalOpen(true)}
            disabled={generateMatches.isPending}
            className="w-full whitespace-nowrap sm:w-auto"
          >
            ⚡️ Сгенерировать 4 круга
          </Button>
        )}
      </div>

      {canManageMatches && <AddMatchForm training={training} />}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : sortedRounds.length > 0 ? (
        <div className="space-y-8">
          {sortedRounds.map(([roundNumber, roundMatches]) => (
            <div key={roundNumber} className="space-y-3">
              {sortedRounds.length > 1 && (
                <h3 className="text-md border-b border-slate-800 pb-2 font-semibold text-slate-300">
                  Круг {roundNumber}
                </h3>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {roundMatches?.map((match) => {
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
                      key={match.id}
                      match={match}
                      stats={stats}
                      isLoading={statsLoading}
                      isAdmin={canManageMatches}
                      groupId={training.group_id}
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
          На этом сборе еще не было матчей.
        </div>
      )}

      <ConfirmModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        onConfirm={handleGenerate}
        isLoading={generateMatches.isPending}
        title="Сгенерировать сетку матчей?"
        message={`Будут созданы ${activeTeams.length * (activeTeams.length - 1) * 2} матчей (как черновики).`}
        confirmText="Сгенерировать"
        variant="primary"
        error={generateMatches.error?.message}
      />
    </div>
  );
};
