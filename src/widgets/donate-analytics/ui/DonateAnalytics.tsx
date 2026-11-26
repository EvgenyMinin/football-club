import dayjs from 'dayjs';


import { useDonateClicks } from 'entities/group';

import { pluralize } from 'shared/lib';
import { Skeleton } from 'shared/ui';

export const DonateAnalytics = ({ groupId }: { groupId: string }) => {
  const { data: stats, isLoading } = useDonateClicks(groupId, true);

  if (isLoading) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <div>
        <h3 className="text-lg font-bold text-slate-100">Аналитика донатов</h3>
        <p className="text-sm text-slate-400">Кто нажимал на кнопку поддержки</p>
      </div>

      {!stats || stats.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-slate-500">
          Пока никто не нажимал на кнопку.
        </div>
      ) : (
        <div className="divide-y divide-slate-800/50 rounded-lg border border-slate-800 bg-slate-950/50">
          {stats.map((stat) => (
            <div
              key={stat.user_id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              {/* Левая часть: Аватар и Имя */}
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-400">
                  {stat.name.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-sm font-medium text-slate-200 sm:text-base">{stat.name}</span>
              </div>

              {/* Правая часть: Дата и Кол-во кликов */}
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <div className="text-xs text-slate-500">
                  {dayjs(stat.last_click).format('DD.MM.YYYY HH:mm')}
                </div>
                <div className="shrink-0 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-400 sm:text-sm">
                  {pluralize(stat.clicks, ['клик', 'клика', 'кликов'])}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
