import { useState } from 'react';

import { Link } from 'react-router-dom';

import { useDeleteMatch, useMatchStats } from 'entities/match';

import type { MatchRow } from 'shared/api/database.types';
import { ConfirmModal, Skeleton } from 'shared/ui';

interface MatchCardProps {
  match: MatchRow;
  isAdmin: boolean;
  groupId: string;
  teamAName: string;
  teamBName: string;
}

export const MatchCard = ({ match, isAdmin, groupId, teamAName, teamBName }: MatchCardProps) => {
  const deleteMatch = useDeleteMatch(match.training_id);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Запрашиваем статистику матча
  const { data: stats, isLoading } = useMatchStats(match.id);

  const handleConfirmDelete = () => {
    deleteMatch.mutate(match.id, {
      onSuccess: () => setIsDeleteModalOpen(false),
    });
  };

  // Считаем голы для каждой команды
  const scoreA =
    (stats?.filter((s) => s.team === match.team_a).reduce((sum, s) => sum + s.goals, 0) ?? 0) +
    (stats
      ?.filter((s) => s.team === match.team_b)
      .reduce((sum, s) => sum + (s.own_goals || 0), 0) ?? 0);

  const scoreB =
    (stats?.filter((s) => s.team === match.team_b).reduce((sum, s) => sum + s.goals, 0) ?? 0) +
    (stats
      ?.filter((s) => s.team === match.team_a)
      .reduce((sum, s) => sum + (s.own_goals || 0), 0) ?? 0);

  return (
    <>
      <div className="relative flex flex-col rounded-xl border border-slate-800 bg-slate-900 transition-colors hover:border-slate-600">
        {isAdmin && (
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="absolute top-3 right-3 z-10 text-slate-500 transition-colors hover:text-red-400"
            title="Удалить матч"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        )}

        <Link
          to={`/groups/${groupId}/trainings/${match.training_id}/matches/${match.id}`}
          state={{ activeTab: 'matches' }}
          className="flex h-full flex-col gap-2 p-4"
        >
          <div className="flex items-center justify-between px-2 pt-2">
            <span className="flex-1 text-left font-semibold text-slate-200">{teamAName}</span>

            <div className="flex items-center gap-2 px-4">
              {isLoading ? (
                // Показываем скелетон, пока грузится статистика
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <span className="text-2xl font-bold text-slate-100">{scoreA}</span>
                  <span className="text-slate-500">:</span>
                  <span className="text-2xl font-bold text-slate-100">{scoreB}</span>
                </>
              )}
            </div>

            <span className="flex-1 text-right font-semibold text-slate-200">{teamBName}</span>
          </div>

          <div className="mt-2 flex items-center justify-center gap-2 text-xs">
            {match.is_published ? (
              <span className="rounded bg-green-900/30 px-2 py-1 text-green-400">Опубликован</span>
            ) : (
              <span className="rounded bg-yellow-900/30 px-2 py-1 text-yellow-400">Черновик</span>
            )}
          </div>
        </Link>
      </div>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        isLoading={deleteMatch.isPending}
        title="Удалить матч?"
        message="Вы уверены, что хотите удалить этот матч? Вся статистика голов и передач будет безвозвратно стерта."
      />
    </>
  );
};
