import { useMemo, useState, type ReactNode } from 'react';

import { useNavigate } from 'react-router-dom';

import {
  initializeMatchStats,
  type MatchStatChange,
  useMatchStats,
  usePublishMatch,
  useUpdateStat,
} from 'entities/match';
import { monthlyAwardLabels, useGroupAwards } from 'entities/player-stats';
import { useSignups } from 'entities/signup';

import type { MatchRow, TeamKey, TrainingRow } from 'shared/api/database.types';
import { getMatchScore } from 'shared/lib/getMatchScore';
import { Button, Skeleton } from 'shared/ui';

type QuickPlayer = { id: string; name: string };

const editableStats = [
  { field: 'goals', label: 'Голы' },
  { field: 'assists', label: 'Передачи' },
  { field: 'own_goals', label: 'Автоголы' },
] as const;

type GoalSelection = { team: TeamKey; field: 'goals' | 'own_goals' };

type QuickGoal = GoalSelection & {
  scorer: QuickPlayer;
  assist?: QuickPlayer;
};

export const MatchEditor = ({
  match,
  training,
  canEdit,
  afterScore,
}: {
  match: MatchRow;
  training: TrainingRow;
  canEdit: boolean;
  afterScore?: ReactNode;
}) => {
  const navigate = useNavigate();
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);
  const {
    data: stats,
    missingNames,
    isLoading: statsLoading,
    isError: statsError,
  } = useMatchStats(
    match,
    signups?.map((s) => s.user_id),
  );

  const updateStat = useUpdateStat(match);
  const publishMatch = usePublishMatch(match);
  const [goalSelection, setGoalSelection] = useState<GoalSelection>();
  const [choosingAssist, setChoosingAssist] = useState(false);
  const [lastGoal, setLastGoal] = useState<QuickGoal>();
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');

  const isBusy = updateStat.isPending || publishMatch.isPending || publishing;
  const choosingEvent = goalSelection !== undefined || choosingAssist;

  // Загружаем награды игроков группы
  const { data: allAwards } = useGroupAwards(training.group_id);

  // Группируем награды по игрокам (Map<userId, Map<award_type, count>>)
  const awardsMap = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    allAwards?.forEach((a) => {
      if (!map.has(a.user_id)) map.set(a.user_id, new Map());
      const userAwards = map.get(a.user_id)!;
      userAwards.set(a.award_type, (userAwards.get(a.award_type) || 0) + 1);
    });
    return map;
  }, [allAwards]);

  if (signupsLoading || statsLoading) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!stats || !signups) {
    return (
      <p role="alert" className="p-4 text-sm text-amber-400">
        Не удалось загрузить состав или счёт. Обновите страницу.
      </p>
    );
  }

  const teamAPlayers =
    signups?.filter((s) => s.status === 'going' && s.team === match.team_a) || [];
  const teamBPlayers =
    signups?.filter((s) => s.status === 'going' && s.team === match.team_b) || [];

  const isEditable = canEdit && !match.is_published;
  const contributors =
    stats?.filter(({ goals, assists, own_goals }) => goals > 0 || assists > 0 || own_goals > 0) ??
    [];

  const { scoreA, scoreB } = getMatchScore(match, stats ?? []);

  const getStat = (userId: string) =>
    stats?.find((s) => s.user_id === userId) || { goals: 0, assists: 0, own_goals: 0 };

  const saveStats = (changes: MatchStatChange[], onSuccess: () => void) => {
    if (!isEditable || isBusy) return;
    updateStat.mutate({ requestId: crypto.randomUUID(), changes }, { onSuccess });
  };

  const adjustStat = (
    player: QuickPlayer,
    team: TeamKey,
    field: MatchStatChange['field'],
    delta: 1 | -1,
  ) => {
    if (choosingEvent) return;
    saveStats([{ user_id: player.id, team, field, delta }], () => setLastGoal(undefined));
  };

  const getQuickPlayers = (team: TeamKey) =>
    (team === match.team_a ? teamAPlayers : teamBPlayers).map((p) => ({
      id: p.user_id,
      name: p.profile?.name || 'Игрок',
    }));

  const addGoal = (selection: GoalSelection, scorer: QuickPlayer) => {
    const { team, field } = selection;
    saveStats([{ user_id: scorer.id, team, field, delta: 1 }], () => {
      setLastGoal({ ...selection, scorer });
      setGoalSelection(undefined);
      setChoosingAssist(field === 'goals' && getQuickPlayers(team).length > 1);
    });
  };

  const addAssist = (goal: QuickGoal, assist: QuickPlayer) => {
    saveStats([{ user_id: assist.id, team: goal.team, field: 'assists', delta: 1 }], () => {
      setLastGoal({ ...goal, assist });
      setChoosingAssist(false);
    });
  };

  const undoGoal = (goal: QuickGoal) => {
    const changes: MatchStatChange[] = [
      { user_id: goal.scorer.id, team: goal.team, field: goal.field, delta: -1 },
    ];
    if (goal.assist) {
      changes.push({ user_id: goal.assist.id, team: goal.team, field: 'assists', delta: -1 });
    }
    saveStats(changes, () => {
      setLastGoal(undefined);
      setChoosingAssist(false);
    });
  };

  const getTeamName = (teamKey: string) => {
    const nameKey = `team_${teamKey.toLowerCase()}_name` as keyof TrainingRow;
    return (training[nameKey] as string) || `Команда ${teamKey}`;
  };

  const handlePublishToggle = async () => {
    if (!canEdit || isBusy || choosingEvent) return;
    const isPublishing = !match.is_published;
    setPublishError('');
    setPublishing(true);

    try {
      if (isPublishing) {
        await initializeMatchStats(
          match.id,
          teamAPlayers.map((p) => p.user_id),
          teamBPlayers.map((p) => p.user_id),
          match.team_a,
          match.team_b,
        );
      }
      await publishMatch.mutateAsync(isPublishing);
      if (isPublishing) {
        navigate(`/groups/${training.group_id}/trainings/${training.id}`, {
          state: { activeTab: 'matches' },
        });
      }
    } catch {
      setPublishError(
        isPublishing
          ? 'Не удалось опубликовать результат. Попробуйте ещё раз.'
          : 'Не удалось вернуть матч в черновик. Попробуйте ещё раз.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const renderPlayerAwards = (userId: string) => {
    const playerAwards = awardsMap.get(userId);
    if (!playerAwards) return null;

    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
        {playerAwards.has('top_wins') && (
          <span title={monthlyAwardLabels.top_wins} className="flex items-center">
            🥇 {playerAwards.get('top_wins')}
          </span>
        )}
        {playerAwards.has('top_scorer') && (
          <span title={monthlyAwardLabels.top_scorer} className="flex items-center">
            ⚽ {playerAwards.get('top_scorer')}
          </span>
        )}
        {playerAwards.has('top_assister') && (
          <span title={monthlyAwardLabels.top_assister} className="flex items-center">
            🎯 {playerAwards.get('top_assister')}
          </span>
        )}
        {playerAwards.has('top_g_plus_a') && (
          <span title={monthlyAwardLabels.top_g_plus_a} className="flex items-center">
            ⚡ {playerAwards.get('top_g_plus_a')}
          </span>
        )}
        {playerAwards.has('top_utility') && (
          <span title={monthlyAwardLabels.top_utility} className="flex items-center">
            👑 {playerAwards.get('top_utility')}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-slate-950 p-4 shadow-inner sm:flex-row sm:gap-2">
        <div className="flex-1 text-center text-lg font-bold text-slate-200 sm:text-right">
          {getTeamName(match.team_a)}
        </div>
        <div className="shrink-0 rounded-lg bg-slate-900 px-6 py-2 text-3xl font-black whitespace-nowrap text-slate-100 shadow">
          <span aria-live="polite">
            {scoreA} : {scoreB}
          </span>
        </div>
        <div className="flex-1 text-center text-lg font-bold text-slate-200 sm:text-left">
          {getTeamName(match.team_b)}
        </div>
      </div>

      {(isEditable || isBusy || updateStat.isError || statsError) && (
        <div role="status" className="-mt-4 min-h-5 text-center text-xs font-medium text-slate-400">
          {updateStat.isPaused || publishMatch.isPaused ? (
            <span className="text-amber-400">Ждём сеть. Не закрывайте страницу до сохранения.</span>
          ) : isBusy ? (
            'Сохраняем…'
          ) : updateStat.isError ? (
            <span className="text-red-400">Не удалось подтвердить сохранение. Проверьте счёт.</span>
          ) : statsError ? (
            <span className="text-amber-400">Не удалось обновить счёт. Данные могут устареть.</span>
          ) : updateStat.isSuccess ? (
            <span className="text-green-400">✓ Сохранено</span>
          ) : null}
        </div>
      )}

      {afterScore}

      {isEditable && (
        <>
          {goalSelection === undefined && !choosingAssist && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[match.team_a, match.team_b].map((team) => (
                <section
                  key={team}
                  className="grid min-w-0 gap-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3"
                >
                  <h4 className="border-b border-slate-800 pb-2 text-sm font-semibold wrap-anywhere text-slate-100">
                    {getTeamName(team)}
                  </h4>
                  <Button
                    className="min-h-11"
                    disabled={isBusy || getQuickPlayers(team).length === 0}
                    onClick={() => {
                      updateStat.reset();
                      setGoalSelection({ team, field: 'goals' });
                    }}
                  >
                    ⚽ Гол
                  </Button>
                  <Button
                    className="min-h-11"
                    variant="secondary"
                    disabled={isBusy || getQuickPlayers(team).length === 0}
                    onClick={() => {
                      updateStat.reset();
                      setGoalSelection({ team, field: 'own_goals' });
                    }}
                  >
                    🥅 Автогол
                  </Button>
                </section>
              ))}
            </div>
          )}

          {goalSelection !== undefined && (
            <>
              <p className="text-sm text-slate-300">
                {goalSelection.field === 'own_goals' ? 'Кто забил в свои ворота?' : 'Кто забил?'} ·{' '}
                {getTeamName(goalSelection.team)}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {getQuickPlayers(goalSelection.team).map((player) => (
                  <Button
                    key={player.id}
                    className="min-h-11 min-w-0 justify-start text-left wrap-anywhere"
                    variant="secondary"
                    disabled={isBusy}
                    onClick={() => addGoal(goalSelection, player)}
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span>{player.name}</span>
                      {renderPlayerAwards(player.id)}
                    </span>
                  </Button>
                ))}
              </div>
              <Button
                className="min-h-11 w-full sm:w-auto"
                variant="secondary"
                disabled={isBusy}
                onClick={() => {
                  updateStat.reset();
                  setGoalSelection(undefined);
                }}
              >
                Отмена
              </Button>
            </>
          )}

          {lastGoal && (
            <p className="text-sm text-slate-300" aria-live="polite">
              {lastGoal.field === 'own_goals' ? 'Автогол' : 'Гол'} · {lastGoal.scorer.name}
              {lastGoal.assist && ` · Передача · ${lastGoal.assist.name}`}
            </p>
          )}

          {choosingAssist && lastGoal && (
            <>
              <p className="text-sm text-slate-300">Кто отдал передачу?</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {getQuickPlayers(lastGoal.team)
                  .filter((player) => player.id !== lastGoal.scorer.id)
                  .map((player) => (
                    <Button
                      key={player.id}
                      className="min-h-11 min-w-0 justify-start text-left wrap-anywhere"
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => addAssist(lastGoal, player)}
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <span>{player.name}</span>
                        {renderPlayerAwards(player.id)}
                      </span>
                    </Button>
                  ))}
              </div>
              <Button
                className="min-h-11 w-full sm:w-auto"
                variant="secondary"
                disabled={isBusy}
                onClick={() => {
                  updateStat.reset();
                  setChoosingAssist(false);
                }}
              >
                Без передачи
              </Button>
            </>
          )}

          {lastGoal && goalSelection === undefined && (
            <Button
              className="min-h-11 w-full bg-red-950/50 text-red-200 hover:bg-red-900/50 focus:ring-red-500 sm:w-auto"
              variant="secondary"
              disabled={isBusy}
              onClick={() => undoGoal(lastGoal)}
            >
              {lastGoal.field === 'own_goals' ? 'Отменить автогол' : 'Отменить последний гол'}
            </Button>
          )}
        </>
      )}

      <section className="space-y-3 rounded-xl border border-slate-800 p-4">
        <h3 className="font-semibold text-slate-100">Отличились в матче</h3>
        {contributors.length === 0 ? (
          <p className="text-sm text-slate-400">Пока нет голов, передач и автоголов.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {[match.team_a, match.team_b].map((team) => {
              const teamPlayers = contributors.filter((player) => player.team === team);

              return (
                <section key={team} className="min-w-0 rounded-lg bg-slate-950/50 px-3 py-2">
                  <h4 className="border-b border-slate-800 pb-2 text-sm font-semibold wrap-anywhere text-slate-100">
                    {getTeamName(team)}
                  </h4>
                  {teamPlayers.length > 0 ? (
                    <ul className="divide-y divide-slate-800">
                      {teamPlayers.map((player) => (
                        <li
                          key={player.user_id}
                          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="font-medium wrap-anywhere text-slate-200">
                              {missingNames?.find((profile) => profile.id === player.user_id)
                                ?.name ||
                                signups?.find((signup) => signup.user_id === player.user_id)
                                  ?.profile?.name ||
                                'Игрок'}
                            </p>
                            {renderPlayerAwards(player.user_id)}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-300">
                            {player.goals > 0 && (
                              <span aria-label={`Голы: ${player.goals}`} title="Голы">
                                ⚽ {player.goals}
                              </span>
                            )}
                            {player.assists > 0 && (
                              <span aria-label={`Передачи: ${player.assists}`} title="Передачи">
                                🎯 {player.assists}
                              </span>
                            )}
                            {player.own_goals > 0 && (
                              <span aria-label={`Автоголы: ${player.own_goals}`} title="Автоголы">
                                🥅 {player.own_goals}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-2 text-sm text-slate-400">Пока никто не отличился.</p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>

      {isEditable && (
        <details className="group rounded-xl border border-slate-800 p-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-slate-100">
            Редактировать статистику
            <span aria-hidden="true" className="group-open:rotate-180">
              ⌄
            </span>
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {[match.team_a, match.team_b].map((team) => {
              const players = getQuickPlayers(team);

              return (
                <section key={team} className="min-w-0 rounded-lg bg-slate-950/50 px-3 py-2">
                  <h4 className="border-b border-slate-800 pb-2 font-medium wrap-anywhere text-slate-100">
                    {getTeamName(team)}
                  </h4>
                  {players.length === 0 ? (
                    <p className="py-2 text-sm text-slate-400">Нет игроков в команде.</p>
                  ) : (
                    <ul className="divide-y divide-slate-800">
                      {players.map((player) => (
                        <li key={player.id} className="space-y-2 py-3">
                          <p className="font-medium wrap-anywhere text-slate-200">{player.name}</p>
                          {renderPlayerAwards(player.id)}
                          {editableStats.map(({ field, label }) => {
                            const value = getStat(player.id)[field] ?? 0;
                            return (
                              <div
                                key={field}
                                className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-1.5"
                              >
                                <span className="text-sm wrap-anywhere text-slate-400">
                                  {label}
                                </span>
                                <Button
                                  variant="secondary"
                                  className="size-11 px-0 py-0"
                                  aria-label={`Уменьшить: ${label}, ${player.name}`}
                                  disabled={isBusy || choosingEvent || value === 0}
                                  onClick={() => adjustStat(player, team, field, -1)}
                                >
                                  −
                                </Button>
                                <span className="min-w-5 text-center text-slate-100 tabular-nums">
                                  {value}
                                </span>
                                <Button
                                  variant="secondary"
                                  className="size-11 px-0 py-0"
                                  aria-label={`Увеличить: ${label}, ${player.name}`}
                                  disabled={isBusy || choosingEvent}
                                  onClick={() => adjustStat(player, team, field, 1)}
                                >
                                  +
                                </Button>
                              </div>
                            );
                          })}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </details>
      )}

      {canEdit && (
        <div className="border-t border-slate-800 pt-6 text-center">
          {training.is_completed && (
            <p className="mb-3 text-sm text-slate-400">
              {match.is_published
                ? 'Чтобы исправить статистику, верните матч в черновик. Сбор останется завершённым.'
                : 'Матч скрыт от игроков. После исправления опубликуйте результат снова.'}
            </p>
          )}
          <Button
            variant={match.is_published ? 'secondary' : 'primary'}
            isLoading={publishMatch.isPending || publishing}
            disabled={isBusy || choosingEvent}
            onClick={handlePublishToggle}
            className="w-full min-w-[250px] sm:w-auto"
          >
            {match.is_published ? 'Отменить публикацию (в черновик)' : '✅ Опубликовать результат'}
          </Button>
          {publishError && (
            <p role="alert" className="mt-3 text-sm text-red-400">
              {publishError}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
