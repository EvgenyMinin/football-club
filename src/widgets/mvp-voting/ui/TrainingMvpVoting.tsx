import { useEffect, useState } from 'react';

import { useSession } from 'app/providers';

import { useSignups } from 'entities/signup';
import { useTrainingMvpVotes, useCastTrainingMvpVote } from 'entities/training';

import type { TrainingRow } from 'shared/api/database.types';
import { cn, pluralize } from 'shared/lib';
import { ConfirmModal, Skeleton } from 'shared/ui';

const VOTE_FORMS: [string, string, string] = ['голос', 'голоса', 'голосов'];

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

  // 09:00 UTC соответствует полудню по Москве.
  const closesAt = training.completed_at
    ? Date.parse(training.date + 'T09:00:00Z') + 24 * 60 * 60 * 1000
    : 0;
  const [now, setNow] = useState(Date.now);
  const isTimeOver = now >= closesAt;

  useEffect(() => {
    if (isTimeOver) return;

    const delay = Math.min(Math.max(0, closesAt - Date.now()), 2_147_483_647);
    const timeout = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timeout);
  }, [closesAt, isTimeOver, now]);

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

  const rankedCandidates = candidates.filter((candidate) => candidate.votes > 0);
  const totalVotes = rankedCandidates.reduce((total, candidate) => total + candidate.votes, 0);

  const hasVoted = Boolean(myVote);
  const showVoteButtons = hasAttended && !hasVoted && !isTimeOver;

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-xl font-bold text-slate-100">MVP сбора</h3>
          {!isTimeOver && (hasAttended || hasVoted) && (
            <p className="mt-1 flex items-center gap-2 text-sm text-slate-400">
              {hasVoted ? (
                <>
                  <span
                    aria-hidden="true"
                    className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-400"
                  >
                    ✓
                  </span>
                  Ваш голос учтён
                </>
              ) : (
                'Голосование открыто до 12:00 МСК следующего дня после сбора'
              )}
            </p>
          )}
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-400">
          {isTimeOver ? 'Голосование закрыто' : 'Идёт голосование'}
        </span>
      </header>

      {(isTimeOver || showVoteButtons) && leaders.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-xl"
          >
            ⭐
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-amber-400">
              {isTimeOver
                ? leaders.length === 1
                  ? 'Победитель'
                  : 'Победители'
                : leaders.length === 1
                  ? 'Лидер голосования'
                  : 'Лидеры голосования'}
            </p>
            <ul className="space-y-1 text-lg leading-tight font-semibold text-slate-100">
              {leaders.map((candidate) => (
                <li key={candidate.id} className="wrap-anywhere">
                  {candidate.name}
                  {candidate.isVirtual && (
                    <span className="ml-1 text-sm" title="Виртуальный игрок">
                      👻
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-sm text-slate-400">
              {leaders.length > 1 ? 'У каждого по ' : ''}
              {pluralize(maxVotes, VOTE_FORMS)}
            </p>
          </div>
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
      ) : isTimeOver ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-semibold text-slate-100">Итоги голосования</h4>
            {totalVotes > 0 && (
              <span className="text-sm text-slate-400">
                Всего {pluralize(totalVotes, VOTE_FORMS)}
              </span>
            )}
          </div>
          {rankedCandidates.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-700 px-4 py-5 text-center text-sm text-slate-400">
              Пока никто не получил голосов.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 overflow-hidden rounded-xl border border-slate-800">
              {rankedCandidates.map((candidate) => {
                const isMyPick = myVote?.candidate_id === candidate.id;
                const share = (candidate.votes / totalVotes) * 100;

                return (
                  <li
                    key={candidate.id}
                    className={cn('space-y-2 px-3 py-3 sm:px-4', isMyPick && 'bg-green-900/15')}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold wrap-anywhere text-slate-100">
                          {candidate.name}
                          {candidate.isVirtual && (
                            <span className="ml-1 text-xs" title="Виртуальный игрок">
                              👻
                            </span>
                          )}
                          {candidate.isMe && (
                            <span className="ml-1 text-xs font-normal text-slate-400">(Вы)</span>
                          )}
                        </p>
                        {isMyPick && <p className="mt-0.5 text-xs text-green-400">Ваш голос</p>}
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-slate-200 tabular-nums">
                        {pluralize(candidate.votes, VOTE_FORMS)}
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-1.5 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div
                        className={cn(
                          'h-full rounded-full',
                          candidate.votes === maxVotes ? 'bg-amber-500' : 'bg-green-500',
                        )}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : hasVoted ? null : (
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
        isOpen={!isTimeOver && candidateToVote !== null}
        onClose={() => setCandidateToVote(null)}
        onConfirm={() => {
          if (!candidateToVote || Date.now() >= closesAt) return;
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
    </section>
  );
};
