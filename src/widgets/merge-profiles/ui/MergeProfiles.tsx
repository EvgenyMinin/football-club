import { useMemo, useState } from 'react';

import { useGroupPlayers, useMergeProfiles } from 'entities/group';

import { cn } from 'shared/lib';
import { Button, ConfirmModal, Input, Skeleton } from 'shared/ui';

export const MergeProfiles = ({ groupId }: { groupId: string }) => {
  const { data: players, isLoading } = useGroupPlayers(groupId);
  const mergeProfiles = useMergeProfiles(groupId);

  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');

  // Стейты для поиска
  const [searchSource, setSearchSource] = useState('');
  const [searchTarget, setSearchTarget] = useState('');

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Фильтрация списков по поиску
  const filteredSources = useMemo(() => {
    if (!players) return [];
    return players.filter((p) => p.name.toLowerCase().includes(searchSource.toLowerCase()));
  }, [players, searchSource]);

  const filteredTargets = useMemo(() => {
    if (!players) return [];
    return players.filter((p) => p.name.toLowerCase().includes(searchTarget.toLowerCase()));
  }, [players, searchTarget]);

  if (isLoading) return <Skeleton className="h-40 w-full" />;

  const sourcePlayer = players?.find((p) => p.id === sourceId);
  const targetPlayer = players?.find((p) => p.id === targetId);

  const handleMerge = () => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    mergeProfiles.mutate(
      { sourceId, targetId },
      {
        onSuccess: () => {
          setIsConfirmOpen(false);
          setSourceId('');
          setTargetId('');
          setSearchSource('');
          setSearchTarget('');
        },
      },
    );
  };

  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <div>
        <h3 className="text-lg font-bold text-slate-100">Объединение профилей</h3>
        <p className="text-sm text-slate-400">
          Перенесите всю статистику с виртуального профиля на зарегистрированный.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Левая колонка: Откуда переносим */}
        <div className="flex flex-col gap-2">
          <label htmlFor="search-source" className="text-sm font-medium text-slate-300">
            Кого удалить (откуда берем статы):
          </label>
          <Input
            id="search-source"
            placeholder="Поиск по имени..."
            value={searchSource}
            onChange={(e) => setSearchSource(e.target.value)}
            className="h-10 text-base"
          />
          <div className="flex max-h-[250px] flex-col gap-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/50 p-2">
            {filteredSources.map((p) => (
              <button
                key={p.id}
                onClick={() => setSourceId(p.id)}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                  sourceId === p.id
                    ? 'bg-red-900/40 text-red-200'
                    : 'text-slate-300 hover:bg-slate-800',
                )}
              >
                <span className="truncate">{p.name}</span>
                <span className="text-[10px] uppercase opacity-50">
                  {p.is_virtual ? 'вирт' : 'реал'}
                </span>
              </button>
            ))}
            {filteredSources.length === 0 && (
              <div className="py-4 text-center text-xs text-slate-500">Не найдено</div>
            )}
          </div>
        </div>

        {/* Правая колонка: Куда переносим */}
        <div className="flex flex-col gap-2">
          <label htmlFor="search-target" className="text-sm font-medium text-slate-300">
            Кому оставить (куда переносим):
          </label>
          <Input
            id="search-target"
            placeholder="Поиск по имени..."
            value={searchTarget}
            onChange={(e) => setSearchTarget(e.target.value)}
            className="h-10 text-base"
          />
          <div className="flex max-h-[250px] flex-col gap-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/50 p-2">
            {filteredTargets.map((p) => (
              <button
                key={p.id}
                onClick={() => setTargetId(p.id)}
                disabled={p.id === sourceId}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                  targetId === p.id
                    ? 'bg-green-900/40 text-green-200'
                    : 'text-slate-300 hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent',
                )}
              >
                <span className="truncate">{p.name}</span>
                <span className="text-[10px] uppercase opacity-50">
                  {p.is_virtual ? 'вирт' : 'реал'}
                </span>
              </button>
            ))}
            {filteredTargets.length === 0 && (
              <div className="py-4 text-center text-xs text-slate-500">Не найдено</div>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-slate-950 p-4 text-center text-sm text-slate-400">
        {sourcePlayer && targetPlayer ? (
          <>
            Статистика перейдет с{' '}
            <span className="font-bold text-red-400">{sourcePlayer.name}</span> на{' '}
            <span className="font-bold text-green-400">{targetPlayer.name}</span>
          </>
        ) : (
          'Выберите профили для объединения'
        )}
      </div>

      <Button
        variant="danger"
        onClick={() => setIsConfirmOpen(true)}
        disabled={!sourceId || !targetId || sourceId === targetId}
        className="w-full"
      >
        Объединить профили
      </Button>

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleMerge}
        isLoading={mergeProfiles.isPending}
        title="Объединить профили?"
        message={`Вся статистика (голы, передачи, матчи) будет перенесена с профиля «${sourcePlayer?.name}» на «${targetPlayer?.name}». Профиль «${sourcePlayer?.name}» будет безвозвратно удален.`}
        confirmText="Объединить"
        variant="danger"
        error={mergeProfiles.error?.message}
      />
    </div>
  );
};
