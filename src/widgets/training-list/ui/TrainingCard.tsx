import { useState } from 'react';

import { Link } from 'react-router-dom';

import { useSession } from 'app/providers';

import { useGroupRole } from 'entities/group';
import { useSignups } from 'entities/signup';
import { useDeleteTraining } from 'entities/training';

import type { TrainingRow } from 'shared/api/database.types';
import { cn, formatDate, isPastDate } from 'shared/lib';
import { ConfirmModal, Skeleton } from 'shared/ui';

export const TrainingCard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { data: signups, isLoading } = useSignups(training.id);

  const { isAdmin, isOwner } = useGroupRole(training.group_id, session?.user.id);
  const deleteTraining = useDeleteTraining(training.group_id);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const goingCount = signups?.filter((s) => s.status === 'going').length ?? 0;
  const isPast = isPastDate(training.date) || training.is_completed;

  // Логика: админ может удалять только будущие, а владелец — вообще любые
  const canDelete = isAdmin && (!isPast || isOwner);

  const handleConfirmDelete = () => {
    deleteTraining.mutate(training.id, {
      onSuccess: () => setIsDeleteModalOpen(false),
    });
  };

  return (
    <>
      <div
        className={cn(
          'space-y-4 rounded-xl border p-5 shadow-lg transition-colors',
          isPast
            ? 'border-slate-800/50 bg-slate-900/50 opacity-75'
            : 'border-slate-800 bg-slate-900',
        )}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3
              className={cn(
                'text-lg font-bold hover:underline',
                isPast ? 'text-slate-400' : 'text-slate-100',
              )}
            >
              <Link to={`/groups/${training.group_id}/trainings/${training.id}`}>
                {training.title}
              </Link>
            </h3>
            <p className="text-sm text-slate-400">{formatDate(training.date)}</p>
          </div>

          <div className="flex flex-col items-end gap-2">
            {isLoading ? (
              <Skeleton className="h-6 w-20" />
            ) : (
              <span className="text-sm font-medium text-slate-300">В составе: {goingCount}</span>
            )}

            {/* Показываем корзину, если canDelete === true */}
            {canDelete && (
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="text-slate-500 transition-colors hover:text-red-400"
                title="Удалить тренировку"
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
          </div>
        </div>

        {isPast ? (
          <div className="border-t border-slate-800/50 pt-4 text-sm text-slate-500">
            Тренировка завершена
          </div>
        ) : (
          <div className="border-t border-slate-800 pt-4 text-sm text-slate-400">
            Перейдите на страницу тренировки, чтобы посмотреть состав и матчи.
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        isLoading={deleteTraining.isPending}
        title="Удалить тренировку?"
        message={`Вы уверены, что хотите удалить «${training.title}»? Все результаты матчей, статистика и записи игроков будут безвозвратно стерты.`}
        error={deleteTraining.error?.message}
      />
    </>
  );
};
