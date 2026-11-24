import { useState } from 'react';

import dayjs from 'dayjs';

import { useSession } from 'app/providers';

import { useSignups } from 'entities/signup';
import { useTrainingMvpVotes, useCastTrainingMvpVote } from 'entities/training';

import type { TrainingRow } from 'shared/api/database.types';
import { pluralize } from 'shared/lib';
import { ConfirmModal, Skeleton } from 'shared/ui';

const VOTE_FORMS: [string, string, string] = ['голос', 'голоса', 'голосов'];
const VOTE_WINDOW_HOURS = 12;

type Candidate = {
  id: string;
  name: string;
  votes: number;
  isMe: boolean;
  isVirtual: boolean;
};

export const TrainingMvpVoting = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();
  const { data: votes, isLoading: votesLoading } = useTrainingMvpVotes(training.id);
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);
  const castVote = useCastTrainingMvpVote(training.id);

  const [candidateToVote, setCandidateToVote] = useState<Candidate | null>(null);

  // Голосование закрывается через 12 часов после завершения сборов
  const isTimeOver = training.completed_at
    ? dayjs().isAfter(dayjs(training.completed_at).add(VOTE_WINDOW_HOURS, 'hour'))
    : true;

  if (votesLoading || signupsLoading) return <Skeleton className="h-40 w-full" />;

  const mySignup = signups?.find((s) => s.user_id === session?.user.id);
  const hasAttended = mySignup?.status === 'going';
  const myVote = votes?.find((v) => v.voter_id === session?.user.id);

  const voteCounts =
    votes?.reduce(
      (acc, vote) => {
        acc[vote.candidate_id] = (acc[vote.candidate_id] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    ) || {};

  const candidates: Candidate[] =
    signups
      ?.filter((s) => s.status === 'going' && s.team)
      .map((s) => ({
        id: s.user_id,
        name: s.profile?.name || 'Игрок',
        votes: voteCounts[s.user_id] || 0,
        isMe: s.user_id === session?.user.id,
        isVirtual: s.profile?.is_virtual ?? true,
      }))
      .sort((a, b) => b.votes - a.votes) || [];

  const maxVotes = candidates[0]?.votes || 0;
  const leaders = maxVotes > 0 ? candidates.filter((c) => c.votes === maxVotes) : [];

  const hasVoted = Boolean(myVote);
  const showVoteButtons = hasAttended && !hasVoted && !isTimeOver;

  return (
    <div className="space-y-6 rounded-xl border border-amber-500/30 bg-slate-900 p-6 shadow-lg">
      {/* Шапка */}
      <div className="text-center">
        <h3 className="text-xl font-bold text-amber-400">⭐ MVP этого сбора</h3>
        {!isTimeOver && (
          <p className="mt-1 text-sm text-slate-400">
            {hasVoted ? 'Итоги голосования' : 'Кто был лучшим сегодня?'}
          </p>
        )}
      </div>

      {/* Блок с информацией о сроке голосования — только пока оно идёт */}
      {!isTimeOver && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center text-sm">
          <p className="text-slate-300">
            Голосование завершится через 12 часов с момента окончания сбора.
          </p>
        </div>
      )}

      {/* Статус «голосование закрыто» — показываем только если уже закрыто */}
      {isTimeOver && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center">
          <p className="text-sm font-medium text-slate-300">Голосование закрыто</p>
          <p className="mt-1 text-xs text-slate-500">
            Прошло более 12 часов с момента завершения сбора.
          </p>
        </div>
      )}

      {/* Плашка «уже проголосовали» — только пока голосование идёт и пользователь уже голосовал */}
      {!isTimeOver && hasVoted && (
        <div className="rounded-xl border border-green-900/50 bg-green-950/20 p-4 text-center text-sm text-green-400">
          Вы уже проголосовали! Спасибо за участие.
        </div>
      )}

      {/* Лидеры голосования */}
      {leaders.length > 0 && (
        <div className="flex flex-col items-center justify-center space-y-2 rounded-xl bg-amber-500/10 py-4">
          <span className="text-4xl">⭐</span>
          <div className="w-full space-y-1 text-center">
            {leaders.map((c) => (
              <div key={c.id} className="text-lg font-bold text-slate-100">
                <span>{c.name}</span>
                {c.isVirtual && (
                  <span className="text-sm text-slate-400" title="Виртуальный игрок">
                    👻
                  </span>
                )}
              </div>
            ))}
          </div>
          <span className="text-sm text-amber-400">{pluralize(maxVotes, VOTE_FORMS)}</span>
        </div>
      )}

      {showVoteButtons ? (
        /* Кнопки голосования */
        <div className="grid gap-2 sm:grid-cols-2">
          {candidates.map((c) => (
            <button
              key={c.id}
              disabled={c.isMe || castVote.isPending}
              onClick={() => setCandidateToVote(c)}
              className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-left transition-colors hover:border-slate-600 disabled:opacity-50"
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-200">
                  {c.name}{' '}
                  {c.isVirtual && (
                    <span className="text-xs text-slate-400" title="Виртуальный игрок">
                      👻
                    </span>
                  )}
                </span>
                {c.isMe && <span className="text-[10px] text-slate-500">(Вы)</span>}
              </div>
            </button>
          ))}
        </div>
      ) : isTimeOver || hasVoted ? (
        /* Итоги голосования */
        <div className="space-y-2">
          {candidates.map((c) => {
            const isMyPick = myVote?.candidate_id === c.id;
            return (
              <div
                key={c.id}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                  isMyPick
                    ? 'border-green-900/50 bg-green-950/20'
                    : 'border-slate-800 bg-slate-950/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-200">
                    {c.name}{' '}
                    {c.isVirtual && (
                      <span className="text-xs text-slate-400" title="Виртуальный игрок">
                        👻
                      </span>
                    )}
                  </span>
                  {c.isMe && <span className="text-[10px] text-slate-500">(Вы)</span>}
                  {isMyPick && <span className="text-[10px] text-green-400">Ваш выбор</span>}
                </div>
                <span className="text-xs font-bold text-amber-400">
                  {pluralize(c.votes, VOTE_FORMS)}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        /* Не был на сборе — строгий блок с замком */
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>

          <h4 className="text-base font-bold text-slate-200">Доступ ограничен</h4>
          <p className="mt-1 text-sm text-slate-400">
            Голосование за MVP доступно только участникам сбора. Итоги появятся здесь после закрытия
            голосования.
          </p>
        </div>
      )}

      {/* Модалка подтверждения голоса */}
      <ConfirmModal
        isOpen={candidateToVote !== null}
        onClose={() => setCandidateToVote(null)}
        onConfirm={() => {
          if (!candidateToVote) return;
          castVote.mutate(candidateToVote.id, {
            onSuccess: () => setCandidateToVote(null),
          });
        }}
        isLoading={castVote.isPending}
        title="Отдать голос?"
        message={`Вы голосуете за ${candidateToVote?.name ?? ''}. Изменить голос после подтверждения будет нельзя.`}
        confirmText="Подтвердить"
        variant="primary"
        error={castVote.error?.message}
      />
    </div>
  );
};
