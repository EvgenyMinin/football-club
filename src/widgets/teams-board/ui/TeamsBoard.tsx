import { useMemo, useState } from 'react';

import { useSession } from 'app/providers';

import { useGroupPlayers, useGroupRole } from 'entities/group';
import { useMatches, useTrainingStats } from 'entities/match';
import { useGroupAwards, useGroupStats } from 'entities/player-stats';
import {
  useAdminAddSignupsBulk,
  useAdminRemoveSignup,
  useResetAllTeams,
  useSignups,
  useUpdateTeam,
  useUpdateTeamsBulk,
} from 'entities/signup';

import type { TrainingRow, TeamKey } from 'shared/api/database.types';
import { cn, isPastDate } from 'shared/lib';
import { Button, ConfirmModal, Input, Skeleton } from 'shared/ui';

export const TeamsBoard = ({ training }: { training: TrainingRow }) => {
  const { session } = useSession();

  const [searchQuery, setSearchQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);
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

  const { isAdmin, canManageTeams } = useGroupRole(training.group_id, session?.user.id);

  // награды
  const { data: allAwards } = useGroupAwards(training.group_id);

  // Мутации
  const { mutate: updateTeam } = useUpdateTeam(training.id);
  const { mutate: updateTeamsBulk, isPending: isAutoBalancing } = useUpdateTeamsBulk(training.id);
  const { mutate: resetTeams, isPending: isResetting } = useResetAllTeams(training.id);
  const { mutate: addSignupsBulk, isPending: isAdding } = useAdminAddSignupsBulk(training.id);
  const { mutate: removeSignup } = useAdminRemoveSignup(training.id);

  const isPast = isPastDate(training.date) || training.is_completed;
  const canEdit = isAdmin && !isPast;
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
      const matchStats = stats.filter((s) => s.match_id === m.id);
      const scoreA =
        matchStats.filter((s) => s.team === m.team_a).reduce((sum, s) => sum + s.goals, 0) +
        matchStats
          .filter((s) => s.team === m.team_b)
          .reduce((sum, s) => sum + (s.own_goals || 0), 0);
      const scoreB =
        matchStats.filter((s) => s.team === m.team_b).reduce((sum, s) => sum + s.goals, 0) +
        matchStats
          .filter((s) => s.team === m.team_a)
          .reduce((sum, s) => sum + (s.own_goals || 0), 0);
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
      const utility = diff + s.goals + s.assists - (s.own_goals || 0);
      utils.set(s.user_id, (utils.get(s.user_id) || 0) + utility);
    });

    return utils;
  }, [matches, stats]);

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
    const nameKey = `team_${key.toLowerCase()}_name` as keyof TrainingRow;
    return {
      key,
      name: (training[nameKey] as string) || `Команда ${key}`,
    };
  });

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
    if (pool.length === 0) return;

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
    if (!hasAssignedPlayers) return;
    resetTeams(undefined, {
      onSuccess: () => setIsResetModalOpen(false),
    });
  };

  const handleAssign = (userId: string, team: TeamKey | null) => {
    updateTeam({ userId, team });
  };

  const handleAddSelected = () => {
    if (selectedPlayers.length === 0) return;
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
    team: string | null,
    isVirtual: boolean = false,
  ) => {
    const overall = overallUtilities.get(userId) || 0;
    const sessionUtility = sessionUtilities.get(userId) || 0;
    const playerAwards = awardsMap.get(userId);
    const prev = overall - sessionUtility; // Рейтинг ДО сбора

    return (
      <div
        key={userId}
        className="flex flex-col rounded-xl border border-slate-700 bg-slate-800 shadow-sm transition-all hover:border-slate-600"
      >
        {/* ВЕРХНЯЯ СТРОКА: Имя, Призрак, Полезность, Крестик */}
        <div className="flex items-start justify-between gap-2 p-3 pb-2">
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-slate-100" title={name}>
                {name}
              </span>
              {isVirtual && (
                <span title="Виртуальный игрок" className="shrink-0 text-xs text-slate-500">
                  👻
                </span>
              )}
            </div>

            {/* Награды под именем */}
            {playerAwards && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
                {' '}
                {playerAwards.has('top_wins') && (
                  <span
                    title="Больше всего побед"
                    className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                  >
                    🥇 {playerAwards.get('top_wins')}
                  </span>
                )}
                {playerAwards.has('top_scorer') && (
                  <span
                    title="Лучший бомбардир"
                    className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                  >
                    ⚽ {playerAwards.get('top_scorer')}
                  </span>
                )}
                {playerAwards.has('top_assister') && (
                  <span
                    title="Лучший ассистент"
                    className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                  >
                    🎯 {playerAwards.get('top_assister')}
                  </span>
                )}
                {playerAwards.has('top_g_plus_a') && (
                  <span
                    title="Лучший по Г+П"
                    className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                  >
                    ⚡ {playerAwards.get('top_g_plus_a')}
                  </span>
                )}
                {playerAwards.has('top_utility') && (
                  <span
                    title="Самый полезный"
                    className="flex items-center gap-1 rounded bg-slate-900/50 px-1.5 py-0.5"
                  >
                    👑 {playerAwards.get('top_utility')}
                  </span>
                )}
              </div>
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
                onClick={() => removeSignup(userId)}
                className="text-slate-500 transition-colors hover:text-red-400"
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
        </div>

        {/* НИЖНЯЯ СТРОКА: Кнопки команд */}
        {canDistribute && (
          <div className="grid grid-cols-2 gap-2 border-t border-slate-700/50 p-3">
            {activeTeams.map((t) => (
              <button
                key={t.key}
                onClick={() => handleAssign(userId, t.key)}
                disabled={team === t.key}
                className={cn(
                  // Увеличили вертикальные отступы (py-2.5), шрифт (text-sm) и скругление (rounded-lg)
                  'truncate rounded-lg bg-slate-700/80 py-2.5 text-sm font-medium whitespace-nowrap text-slate-200 transition-colors hover:bg-slate-600 disabled:opacity-40',
                  team === t.key &&
                    'bg-green-600 text-white hover:bg-green-600 disabled:opacity-100',
                )}
              >
                {t.name}
              </button>
            ))}
            {team && (
              <button
                onClick={() => handleAssign(userId, null)}
                className={cn(
                  // Кнопку сброса тоже сделали крупнее
                  'truncate rounded-lg bg-red-900/30 py-2.5 text-sm font-medium whitespace-nowrap text-red-300 transition-colors hover:bg-red-800 hover:text-white',
                  activeTeams.length % 2 !== 0 ? 'col-span-2' : 'col-span-1',
                )}
              >
                Сброс
              </button>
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
          'flex flex-col gap-3 rounded-xl border p-3',
          isPool ? 'border-slate-700 bg-slate-800/30' : 'border-slate-800 bg-slate-900/80',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-800/50 pb-2">
          <h3 className="truncate pr-2 text-sm font-bold tracking-wider text-slate-400 uppercase">
            {title}
          </h3>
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
        <div className="flex flex-col gap-2">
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

  const hasPool = pool.length > 0;
  const totalColumns = activeTeams.length + (hasPool ? 1 : 0);

  let gridColsClass = 'lg:grid-cols-2';
  if (totalColumns === 3) gridColsClass = 'lg:grid-cols-3';
  if (totalColumns === 4) gridColsClass = 'lg:grid-cols-4';
  if (totalColumns >= 5) gridColsClass = 'lg:grid-cols-5';

  const editorGridColsClass =
    totalColumns === 2
      ? 'xl:grid-cols-2'
      : totalColumns === 3
        ? 'xl:grid-cols-3'
        : 'xl:grid-cols-4';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-100">Составы</h2>

        <div className="flex flex-wrap items-center gap-2">
          {canDistribute && hasAssignedPlayers && (
            <Button
              variant="secondary"
              onClick={() => setIsResetModalOpen(true)}
              disabled={isAutoBalancing}
            >
              🔄 Сбросить команды
            </Button>
          )}

          {canDistribute && pool.length > 0 && (
            <Button variant="primary" onClick={() => setIsAutoBalanceModalOpen(true)}>
              ⚡️ Распределить автоматически
            </Button>
          )}

          {canEdit && !isEditing && (
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              ✏️ Редактировать
            </Button>
          )}
        </div>
      </div>

      <div
        className={cn(
          'grid items-start gap-6',
          canEdit && isEditing ? 'lg:grid-cols-[300px_1fr]' : 'grid-cols-1',
        )}
      >
        {canEdit && isEditing && (
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-xl lg:sticky lg:top-24">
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
              placeholder="Поиск..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11"
            />

            <div className="mt-2 flex max-h-[400px] flex-col gap-2 overflow-y-auto pr-1">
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
                    <span className="truncate font-medium text-slate-200">
                      {p.name} {p.is_virtual && '👻'}
                    </span>

                    {playerAwards && (
                      <div className="flex shrink-0 items-center gap-1.5 text-xs">
                        {playerAwards.has('top_wins') && (
                          <span className="flex items-center">
                            🥇<span className="ml-0.5">{playerAwards.get('top_wins')}</span>
                          </span>
                        )}
                        {playerAwards.has('top_scorer') && (
                          <span className="flex items-center">
                            ⚽<span className="ml-0.5">{playerAwards.get('top_scorer')}</span>
                          </span>
                        )}
                        {playerAwards.has('top_assister') && (
                          <span className="flex items-center">
                            🎯
                            <span className="ml-0.5">{playerAwards.get('top_assister')}</span>
                          </span>
                        )}
                        {playerAwards.has('top_g_plus_a') && (
                          <span className="flex items-center">
                            ⚡<span className="ml-0.5">{playerAwards.get('top_g_plus_a')}</span>
                          </span>
                        )}
                        {playerAwards.has('top_utility') && (
                          <span className="flex items-center">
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
              disabled={selectedPlayers.length === 0 || isAdding}
              isLoading={isAdding}
              className="mt-2 w-full"
            >
              Добавить ({selectedPlayers.length})
            </Button>
          </div>
        )}

        <div
          className={cn(
            'grid w-full gap-4',
            'grid-cols-1 md:grid-cols-2',
            canEdit && isEditing ? editorGridColsClass : gridColsClass,
          )}
        >
          {hasPool && renderColumn('Ожидают', pool, true)}
          {activeTeams.map((t) => (
            <div key={t.key}>
              {renderColumn(
                t.name,
                goingSignups.filter((s) => s.team === t.key),
              )}
            </div>
          ))}
        </div>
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
