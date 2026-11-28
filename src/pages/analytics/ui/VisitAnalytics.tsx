import { useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { supabase } from 'shared/api/supabase';
import { cn } from 'shared/lib';
import { Skeleton } from 'shared/ui';

const visitTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'short',
  timeStyle: 'short',
});

export function VisitAnalytics({ userId }: { userId: string }) {
  const [days, setDays] = useState<7 | 30>(7);
  const [groupId, setGroupId] = useState('');
  const { data, error, isLoading, isError } = useQuery({
    queryKey: ['author-visit-analytics', userId, days, groupId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_app_visit_analytics', {
        p_days: days,
        p_group_id: groupId || undefined,
      });
      if (error) throw error;
      return data;
    },
  });

  const isUnavailable = error && 'code' in error && error.code === 'PGRST202';
  const maxVisits = Math.max(1, ...(data?.days.map((day) => day.visits) ?? []));
  const selectClass =
    'min-h-11 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100';

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <h2 className="text-xl font-semibold text-slate-100">Посещения приложения</h2>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-sm text-slate-400">
          Период
          <select
            className={selectClass}
            value={days}
            onChange={(event) => setDays(event.target.value === '30' ? 30 : 7)}
          >
            <option value={7}>7 дней</option>
            <option value={30}>30 дней</option>
          </select>
        </label>
        <label className="space-y-1 text-sm text-slate-400">
          Группа
          <select
            className={selectClass}
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
            disabled={!data}
          >
            <option value="">Все группы</option>
            {data?.groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : isError || !data ? (
        <p role="alert" className="text-sm text-red-400">
          {isUnavailable
            ? 'Сбор посещений ещё не подключён к базе.'
            : 'Не удалось загрузить посещения.'}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-800 p-3">
              <dt className="text-sm text-slate-400">Пользователи</dt>
              <dd className="text-2xl font-semibold text-slate-100 tabular-nums">
                {data.active_users}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-800 p-3">
              <dt className="text-sm text-slate-400">Визиты</dt>
              <dd className="text-2xl font-semibold text-slate-100 tabular-nums">{data.visits}</dd>
            </div>
          </dl>

          {data.visits === 0 ? (
            <p className="text-sm text-slate-400">За этот период посещений пока нет.</p>
          ) : (
            <>
              <div className="space-y-2">
                <h3 className="font-semibold text-slate-100">Визиты по дням</h3>
                <ol className="flex h-24 items-end gap-1 rounded-lg bg-slate-950 p-2">
                  {data.days.map(({ day, visits }) => {
                    const label = `${day.split('-').slice(1).reverse().join('.')}: ${visits}`;
                    return (
                      <li key={day} className="flex h-full min-w-0 flex-1 items-end" title={label}>
                        <span className="sr-only">{label}</span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            'w-full rounded-t-sm',
                            visits > 0 ? 'bg-green-500' : 'bg-slate-700',
                          )}
                          style={{ height: visits ? `${(visits / maxVisits) * 100}%` : '2px' }}
                        />
                      </li>
                    );
                  })}
                </ol>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{data.days[0]?.day.split('-').slice(1).reverse().join('.')}</span>
                  <span>{data.days.at(-1)?.day.split('-').slice(1).reverse().join('.')}</span>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-slate-100">Кто заходил</h3>
                <ul className="divide-y divide-slate-800">
                  {data.players.map((player) => (
                    <li
                      key={player.user_id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium wrap-anywhere text-slate-100">{player.name}</p>
                        <time className="text-sm text-slate-400" dateTime={player.last_visit}>
                          {visitTime.format(new Date(player.last_visit))} МСК
                        </time>
                      </div>
                      <span className="shrink-0 text-sm text-slate-300 tabular-nums">
                        {player.visits}
                        <span className="sr-only"> визитов</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
