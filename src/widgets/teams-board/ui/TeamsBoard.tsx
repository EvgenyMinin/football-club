import { useMemo, useState } from 'react';

import { useSession } from 'app/providers';

import { useGroupPlayers, useGroupRole } from 'entities/group';
import { useMatches, useTrainingStats } from 'entities/match';
import {
  calcMatchUtility,
  calcTrainingPlacementBonuses,
  monthlyAwardLabels,
  useGroupAwards,
  useGroupStats,
} from 'entities/player-stats';
import {
  useAdminAddSignupsBulk,
  useAdminRemoveSignup,
  useResetAllTeams,
  useSignups,
  useUpdateTeam,
  useUpdateTeamsBulk,
} from 'entities/signup';
import {
  useUpdateTrainingTeamNames,
  type TrainingTeamNameColumn,
  type TrainingTeamNames,
} from 'entities/training';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { cn, isPastDate } from 'shared/lib';
import { getMatchScore } from 'shared/lib/getMatchScore';
import { Button, ConfirmModal, Input, Skeleton } from 'shared/ui';

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();

  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [teamNamesDraft, setTeamNamesDraft] = useState<TrainingTeamNames | null>(null);
  const [teamPickerPlayer, setTeamPickerPlayer] = useState<string | null>(null);
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);

  const [isAutoBalanceModalOpen, setIsAutoBalanceModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Запросы данных
  const { data: allPlayers, isLoading: playersLoading } = useGroupPlayers(training.group_id);
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);

  // Общая статистика (Зал славы)
  const { data: groupStats } = useGroupStats(training.group_id);
  // Матчи и статистика за ТЕКУЩИЙ сбор (для расчета того, что набрали сегодня)
  const { data: matches } = useMatches(training.id);
  const { data: stats } = useTrainingStats(training.id);

  const { canManageTeams } = useGroupRole(training.group_id, session?.user.id);

  // награды
  const { data: allAwards } = useGroupAwards(training.group_id);

  const updateTeamNames = useUpdateTrainingTeamNames(training.id, training.group_id);

  // Мутации
  const {
    mutate: updateTeam,
    isPending: isMoving,
    isError: moveFailed,
  } = useUpdateTeam(training.id);
  const { mutate: updateTeamsBulk, isPending: isAutoBalancing } = useUpdateTeamsBulk(training.id);
  const { mutate: resetTeams, isPending: isResetting } = useResetAllTeams(training.id);
  const { mutate: addSignupsBulk, isPending: isAdding } = useAdminAddSignupsBulk(training.id);
  const { mutate: removeSignup, isPending: isRemoving } = useAdminRemoveSignup(training.id);

  const isUpdatingRoster = isMoving || isAutoBalancing || isResetting || isAdding || isRemoving;

  const isPast = isPastDate(training.date) || training.is_completed;
  const canEdit = canManageTeams && !isPast;
  const canDistribute = canManageTeams && !isPast;

  // 1. Карта общей полезности (за всё время)
  const overallUtilities = useMemo(() => {
    const utils = new Map<string, number>();
    if (!groupStats) return utils;
    groupStats.forEach((stat) => utils.set(stat.userId, stat.utility));
    return utils;
  }, [groupStats]);

  // 2. Карта полезности, набранной ЗА ЭТОТ СБОР
  const sessionUtilities = useMemo(() => {
    const utils = new Map<string, number>();
    if (!matches || !stats) return utils;

    const publishedMatches = matches.filter((m) => m.is_published);
    const matchScores = new Map<string, { a: number; b: number }>();

    publishedMatches.forEach((m) => {
      const { scoreA, scoreB } = getMatchScore(m, stats);
      matchScores.set(m.id, { a: scoreA, b: scoreB });
    });

    stats.forEach((s) => {
      const match = publishedMatches.find((m) => m.id === s.match_id);
      if (!match) return;

      const score = matchScores.get(match.id) || { a: 0, b: 0 };
      let teamGoals = 0;
      let oppGoals = 0;

      if (s.team === match.team_a) {
        teamGoals = score.a;
        oppGoals = score.b;
      } else if (s.team === match.team_b) {
        teamGoals = score.b;
        oppGoals = score.a;
      }

      const diff = teamGoals - oppGoals;
      const utility = calcMatchUtility(diff, s.goals, s.assists, s.own_goals);
      utils.set(s.user_id, (utils.get(s.user_id) || 0) + utility);
    });

    for (const [userId, bonus] of calcTrainingPlacementBonuses(training, publishedMatches, stats)) {
      utils.set(userId, (utils.get(userId) ?? 0) + bonus);
    }

    return utils;
  }, [training, matches, stats]);

  // 3. Группируем награды по игрокам: Map<userId, Map<award_type, count>>
  const awardsMap = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    allAwards?.forEach((a) => {
      if (!map.has(a.user_id)) map.set(a.user_id, new Map());
      const userAwards = map.get(a.user_id)!;
      userAwards.set(a.award_type, (userAwards.get(a.award_type) || 0) + 1);
    });
    return map;
  }, [allAwards]);

  // Сначала считаем данные (до early return)
  const goingSignups = signups?.filter((s) => s.status === 'going') || [];
  const hasAssignedPlayers = goingSignups.some((s) => s.team !== null);
  const pool = goingSignups.filter((s) => !s.team);

  const availablePlayers =
    allPlayers?.filter((p) => {
      const isNotAdded = !goingSignups.some((s) => s.user_id === p.id);
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return isNotAdded && matchesSearch;
    }) || [];

  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];
  const activeTeams = allTeams.slice(0, training.team_count).map((key) => {
    const nameKey = `team_${key.toLowerCase()}_name` as TrainingTeamNameColumn;
    return {
      key,
      nameKey,
      name: training[nameKey] || `Команда ${key}`,
    };
  });

  const hasEmptyTeamName = activeTeams.some(
    ({ nameKey, name }) => !(teamNamesDraft?.[nameKey] ?? name).trim(),
  );

  if (playersLoading || signupsLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // Скрываем весь блок, если состав пуст и мы не админ
  if (goingSignups.length === 0 && !canEdit) {
    return null;
  }

  const handleAutoBalance = () => {
    if (isUpdatingRoster || pool.length === 0) return;

    // Сортируем по ОБЩЕЙ полезности
    const sortedPool = [...pool].sort(
      (a, b) => (overallUtilities.get(b.user_id) || 0) - (overallUtilities.get(a.user_id) || 0),
    );

    const assignments: { userId: string; team: TeamKey }[] = [];
    let teamIndex = 0;
    let direction = 1;

    sortedPool.forEach((player) => {
      const team = activeTeams[teamIndex].key;
      assignments.push({ userId: player.user_id, team });

      teamIndex += direction;
      if (teamIndex === activeTeams.length) {
        teamIndex = activeTeams.length - 1;
        direction = -1;
      } else if (teamIndex < 0) {
        teamIndex = 0;
        direction = 1;
      }
    });

    updateTeamsBulk(assignments, {
      onSuccess: () => setIsAutoBalanceModalOpen(false),
    });
  };

  const handleResetTeams = () => {
    if (isUpdatingRoster || !hasAssignedPlayers) return;
    resetTeams(undefined, {
      onSuccess: () => setIsResetModalOpen(false),
    });
  };

  const handleAssign = (userId: string, team: TeamKey | null) => {
    if (!canDistribute || isUpdatingRoster) return;
    updateTeam({ userId, team }, { onSuccess: () => setTeamPickerPlayer(null) });
  };

  const handleAddSelected = () => {
    if (isUpdatingRoster || selectedPlayers.length === 0) return;
    addSignupsBulk(selectedPlayers, {
      onSuccess: () => {
        setSelectedPlayers([]);
        setIsEditing(false);
      },
    });
  };

  const togglePlayerSelection = (userId: string) => {
    setSelectedPlayers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const renderPlayerChip = (
    userId: string,
    name: string,
    team: TeamKey | null,
    isVirtual: boolean = false,
  ) => {
    const overall = overallUtilities.get(userId) || 0;
    const sessionUtility = sessionUtilities.get(userId) || 0;
    const playerAwards = awardsMap.get(userId);
    const isTeamPickerOpen = teamPickerPlayer === userId;
    const teamName = activeTeams.find(({ key }) => key === team)?.name;
    const prev = overall - sessionUtility; // Рейтинг ДО сбора

    return (
      <div key={userId} className="min-w-0 rounded-lg border border-slate-800 bg-slate-900/65">
        {/* ВЕРХНЯЯ СТРОКА: Имя, Призрак, Полезность, Крестик */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 p-3 pb-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-sm font-semibold wrap-anywhere text-slate-100" title={name}>
              {name}
            </span>
            {isVirtual && (
              <span title="Виртуальный игрок" className="shrink-0 text-xs text-slate-500">
                👻
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* Полезность: плашка с фоном */}
            <div
              className={cn(
                'rounded-md bg-slate-900/60 px-2 py-0.5 text-xs font-bold',
                overall > 0 ? 'text-purple-400' : overall < 0 ? 'text-red-400' : 'text-slate-400',
              )}
              title="Полезность"
            >
              {isPast && sessionUtility !== 0 ? (
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-500">
                    {prev > 0 ? '+' : ''}
                    {prev}
                  </span>
                  <span className="text-[9px] text-slate-600">→</span>
                  <span>
                    {overall > 0 ? '+' : ''}
                    {overall}
                  </span>
                </div>
              ) : (
                <span>
                  {overall > 0 ? '+' : ''}
                  {overall}
                </span>
              )}
            </div>

            {/* Кнопка удаления */}
            {canEdit && (
              <button
                type="button"
                disabled={isUpdatingRoster}
                aria-label={`Убрать со сбора: ${name}`}
                onClick={() => removeSignup(userId)}
                className="grid size-11 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-red-950/50 hover:text-red-300 disabled:opacity-50"
                title="Убрать со сбора"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {playerAwards && (
            <div className="col-span-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
              {playerAwards.has('top_wins') && (
                <span
                  title={monthlyAwardLabels.top_wins}
                  className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                >
                  🥇 {playerAwards.get('top_wins')}
                </span>
              )}
              {playerAwards.has('top_scorer') && (
                <span
                  title={monthlyAwardLabels.top_scorer}
                  className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                >
                  ⚽ {playerAwards.get('top_scorer')}
                </span>
              )}
              {playerAwards.has('top_assister') && (
                <span
                  title={monthlyAwardLabels.top_assister}
                  className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                >
                  🎯 {playerAwards.get('top_assister')}
                </span>
              )}
              {playerAwards.has('top_g_plus_a') && (
                <span
                  title={monthlyAwardLabels.top_g_plus_a}
                  className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                >
                  ⚡ {playerAwards.get('top_g_plus_a')}
                </span>
              )}
              {playerAwards.has('top_utility') && (
                <span
                  title={monthlyAwardLabels.top_utility}
                  className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                >
                  👑 {playerAwards.get('top_utility')}
                </span>
              )}
            </div>
          )}
        </div>

        {canDistribute && (
          <div className="px-3 pb-3">
            {team && (
              <Button
                variant="secondary"
                aria-expanded={isTeamPickerOpen}
                aria-label={`Команда игрока ${name}: ${teamName ?? 'выбрать команду'}`}
                className="min-h-11 w-full justify-between gap-2 border border-slate-700 px-3 text-left"
                disabled={isUpdatingRoster}
                onClick={() => setTeamPickerPlayer(isTeamPickerOpen ? null : userId)}
              >
                <span className="min-w-0 wrap-anywhere">{teamName ?? 'Выбрать команду'}</span>
                <span aria-hidden="true">{isTeamPickerOpen ? '▴' : '▾'}</span>
              </Button>
            )}
            {(!team || isTeamPickerOpen) && (
              <div className={cn('grid grid-cols-2 gap-2', team && 'mt-2')}>
                {activeTeams.map(({ key, name }) => (
                  <Button
                    key={key}
                    variant="secondary"
                    aria-pressed={team === key}
                    disabled={isUpdatingRoster}
                    className="min-h-11 min-w-0 px-2 text-sm wrap-anywhere aria-pressed:bg-green-900/30 aria-pressed:text-green-300"
                    onClick={() => {
                      if (team === key) setTeamPickerPlayer(null);
                      else handleAssign(userId, key);
                    }}
                  >
                    {name}
                  </Button>
                ))}
                {team && (
                  <Button
                    variant="secondary"
                    disabled={isUpdatingRoster}
                    className="col-span-2 min-h-11 bg-red-950/50 text-sm text-red-200 hover:bg-red-900/50"
                    onClick={() => handleAssign(userId, null)}
                  >
                    Без команды
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderColumn = (title: string, players: typeof goingSignups, isPool = false) => {
    // Считаем общую полезность игроков команды сейчас
    const totalOverall = players.reduce(
      (sum, p) => sum + (overallUtilities.get(p.user_id) || 0),
      0,
    );
    // Считаем, сколько они набрали за этот сбор
    const totalSession = players.reduce(
      (sum, p) => sum + (sessionUtilities.get(p.user_id) || 0),
      0,
    );

    const avgOverall = players.length > 0 ? Math.round(totalOverall / players.length) : 0;
    // Средняя полезность до сбора = (общая - набранная за сбор) / кол-во игроков
    const avgPrev =
      players.length > 0 ? Math.round((totalOverall - totalSession) / players.length) : 0;

    return (
      <div
        className={cn(
          'flex min-w-0 flex-col gap-3 rounded-xl border p-4',
          isPool ? 'border-amber-800/50 bg-amber-950/15' : 'border-slate-800 bg-slate-900/80',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-800/50 pb-2">
          <h3 className="min-w-0 pr-2 font-semibold wrap-anywhere text-slate-100">{title}</h3>
          <div className="flex items-center gap-2">
            {!isPool && players.length > 0 && (
              <div
                className="flex items-center gap-1"
                title="Средняя полезность команды (было → стало)"
              >
                {isPast && avgOverall !== avgPrev ? (
                  <>
                    <span className="text-slate-500">
                      {avgPrev > 0 ? '+' : ''}
                      {avgPrev}
                    </span>
                    <span className="text-slate-600">→</span>
                    <span
                      className={cn(
                        'font-bold',
                        avgOverall > 0
                          ? 'text-green-400'
                          : avgOverall < 0
                            ? 'text-red-400'
                            : 'text-slate-400',
                      )}
                    >
                      {avgOverall > 0 ? '+' : ''}
                      {avgOverall}
                    </span>
                  </>
                ) : (
                  <span
                    className={cn(
                      'font-bold',
                      avgOverall > 0
                        ? 'text-green-400'
                        : avgOverall < 0
                          ? 'text-red-400'
                          : 'text-slate-400',
                    )}
                  >
                    Ср. {avgOverall > 0 ? '+' : ''}
                    {avgOverall}
                  </span>
                )}
              </div>
            )}
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
              {players.length}
            </span>
          </div>
        </div>
        <div className={cn('grid gap-2', isPool && 'md:grid-cols-2')}>
          {players.map((s) =>
            renderPlayerChip(s.user_id, s.profile?.name || 'Игрок', s.team, s.profile?.is_virtual),
          )}
          {players.length === 0 && (
            <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500 italic">
              Пусто
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Составы</h2>
          <p className="mt-1 text-sm text-slate-400">
            Распределено {goingSignups.length - pool.length} из {goingSignups.length}
          </p>
        </div>

        <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          {canEdit && teamNamesDraft === null && (
            <Button
              variant="secondary"
              onClick={() => {
                updateTeamNames.reset();
                setTeamNamesDraft({});
              }}
            >
              Переименовать команды
            </Button>
          )}

          {canDistribute && hasAssignedPlayers && (
            <Button
              variant="secondary"
              onClick={() => setIsResetModalOpen(true)}
              disabled={isUpdatingRoster}
            >
              🔄 Сбросить команды
            </Button>
          )}

          {canDistribute && pool.length > 0 && (
            <Button
              variant="primary"
              disabled={isUpdatingRoster}
              onClick={() => setIsAutoBalanceModalOpen(true)}
            >
              ⚡️ Распределить автоматически
            </Button>
          )}

          {canEdit && !isEditing && (
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Добавить игроков
            </Button>
          )}
        </div>
      </div>

      {canEdit && teamNamesDraft !== null && (
        <form
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (updateTeamNames.isPending) return;

            const changes: TrainingTeamNames = {};
            for (const { nameKey, name } of activeTeams) {
              const nextName = (teamNamesDraft[nameKey] ?? name).trim();
              if (!nextName) return;
              if (teamNamesDraft[nameKey] !== undefined && nextName !== name) {
                changes[nameKey] = nextName;
              }
            }

            if (!Object.keys(changes).length) {
              setTeamNamesDraft(null);
              return;
            }

            updateTeamNames.mutate(changes, { onSuccess: () => setTeamNamesDraft(null) });
          }}
        >
          <h3 className="font-bold text-slate-200">Названия команд</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {activeTeams.map(({ key, nameKey, name }, index) => (
              <label key={key} className="space-y-1 text-sm text-slate-300">
                <span>Команда {index + 1}</span>
                <Input
                  value={teamNamesDraft[nameKey] ?? name}
                  required
                  disabled={updateTeamNames.isPending}
                  onChange={(event) =>
                    setTeamNamesDraft({ ...teamNamesDraft, [nameKey]: event.target.value })
                  }
                />
              </label>
            ))}
          </div>
          {updateTeamNames.error && (
            <p role="alert" className="text-sm text-red-400">
              {updateTeamNames.error.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" isLoading={updateTeamNames.isPending} disabled={hasEmptyTeamName}>
              Сохранить названия
            </Button>
            <Button
              variant="secondary"
              disabled={updateTeamNames.isPending}
              onClick={() => setTeamNamesDraft(null)}
            >
              Отмена
            </Button>
          </div>
        </form>
      )}

      {canEdit && isEditing && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-200">Добавить игроков</h3>
            <button
              onClick={() => setIsEditing(false)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Закрыть
            </button>
          </div>

          <Input
            placeholder="Поиск по имени"
            aria-label="Поиск игроков"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11"
          />

          <div className="mt-2 grid max-h-[400px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {availablePlayers.map((p) => {
              const playerAwards = awardsMap.get(p.id);

              return (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-700 bg-slate-800/50 p-3 text-base transition-colors hover:bg-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={selectedPlayers.includes(p.id)}
                    onChange={() => togglePlayerSelection(p.id)}
                    className="h-5 w-5 shrink-0 rounded border-slate-500 bg-slate-700 text-green-600 focus:ring-green-500 focus:ring-offset-slate-900"
                  />
                  <span className="min-w-0 font-medium wrap-anywhere text-slate-200">
                    {p.name} {p.is_virtual && '👻'}
                  </span>

                  {playerAwards && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {playerAwards.has('top_wins') && (
                        <span title={monthlyAwardLabels.top_wins} className="flex items-center">
                          🥇<span className="ml-0.5">{playerAwards.get('top_wins')}</span>
                        </span>
                      )}
                      {playerAwards.has('top_scorer') && (
                        <span title={monthlyAwardLabels.top_scorer} className="flex items-center">
                          ⚽<span className="ml-0.5">{playerAwards.get('top_scorer')}</span>
                        </span>
                      )}
                      {playerAwards.has('top_assister') && (
                        <span title={monthlyAwardLabels.top_assister} className="flex items-center">
                          🎯
                          <span className="ml-0.5">{playerAwards.get('top_assister')}</span>
                        </span>
                      )}
                      {playerAwards.has('top_g_plus_a') && (
                        <span title={monthlyAwardLabels.top_g_plus_a} className="flex items-center">
                          ⚡<span className="ml-0.5">{playerAwards.get('top_g_plus_a')}</span>
                        </span>
                      )}
                      {playerAwards.has('top_utility') && (
                        <span title={monthlyAwardLabels.top_utility} className="flex items-center">
                          👑
                          <span className="ml-0.5">{playerAwards.get('top_utility')}</span>
                        </span>
                      )}
                    </div>
                  )}
                </label>
              );
            })}
            {availablePlayers.length === 0 && (
              <div className="py-4 text-center text-sm text-slate-500">
                {searchQuery ? 'Не найдено' : 'Все добавлены'}
              </div>
            )}
          </div>

          <Button
            onClick={handleAddSelected}
            disabled={selectedPlayers.length === 0 || isUpdatingRoster}
            isLoading={isAdding}
            className="mt-2 w-full"
          >
            Добавить ({selectedPlayers.length})
          </Button>
        </div>
      )}

      {moveFailed && (
        <p role="alert" className="text-sm text-red-300">
          Не удалось переместить игрока. Попробуйте ещё раз.
        </p>
      )}
      {pool.length > 0 && renderColumn('Ожидают распределения', pool, true)}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {activeTeams.map(({ key, name }) => (
          <div key={key} className="min-w-0">
            {renderColumn(
              name,
              goingSignups.filter((signup) => signup.team === key),
            )}
          </div>
        ))}
      </div>

      <ConfirmModal
        isOpen={isAutoBalanceModalOpen}
        onClose={() => setIsAutoBalanceModalOpen(false)}
        onConfirm={handleAutoBalance}
        isLoading={isAutoBalancing}
        title="Автоматическое распределение?"
        message={`Игроки из списка «Ожидают» (${pool.length} чел.) будут автоматически распределены по ${activeTeams.length} командам на основе их общей полезности. Игроки, которые уже находятся в командах, останутся на своих местах.`}
        confirmText="Распределить"
        variant="primary"
        error={undefined}
      />

      <ConfirmModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={handleResetTeams}
        isLoading={isResetting}
        title="Сбросить команды?"
        message="Все игроки будут убраны из команд и возвращены в список «Ожидают». Вы сможете распределить их заново."
        confirmText="Сбросить"
        variant="danger"
        error={undefined}
      />
    </div>
  );
};
