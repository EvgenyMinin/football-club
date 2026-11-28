import { useMemo, useState } from 'react';

import { Link, Navigate, useParams } from 'react-router-dom';

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import dayjs from 'dayjs';

import { useSession } from 'app/providers';

import { useGroupStats } from 'entities/player-stats';
import { getPlayerStatsColumns } from 'entities/player-stats/model/columns';

import { Skeleton } from 'shared/ui';

type Period = 'all' | 'current_month' | 'custom_month';

export const StatsPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();

  const [sorting, setSorting] = useState<SortingState>([{ id: 'utility', desc: true }]);

  // Стейты для фильтрации
  const [period, setPeriod] = useState<Period>('current_month');
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format('YYYY-MM'));

  // Вычисляем даты на основе выбранного периода
  const { startDate, endDate } = useMemo(() => {
    if (period === 'current_month') {
      return {
        startDate: dayjs().startOf('month').format('YYYY-MM-DD'),
        endDate: dayjs().endOf('month').format('YYYY-MM-DD'),
      };
    }
    if (period === 'custom_month') {
      const d = dayjs(selectedMonth);
      return {
        startDate: d.startOf('month').format('YYYY-MM-DD'),
        endDate: d.endOf('month').format('YYYY-MM-DD'),
      };
    }
    return { startDate: undefined, endDate: undefined };
  }, [period, selectedMonth]);

  // Передаем даты в хук
  const { data: stats, isLoading } = useGroupStats(groupId!, startDate, endDate);

  const table = useReactTable({
    data: stats || [],
    columns: getPlayerStatsColumns(groupId || ''),
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  // Генерируем последние 12 месяцев для выпадающего списка
  const recentMonths = useMemo(() => {
    const months = [];
    // Начальная точка: 1 ноября 2026
    let current = dayjs('2026-11-01');
    // Конечная точка: текущий месяц
    const end = dayjs().endOf('month');

    // Идем от старого к новому, пока не дойдем до текущего месяца
    while (current.isBefore(end)) {
      months.push({
        value: current.format('YYYY-MM'),
        label: current.format('MMMM YYYY'), // Например: Ноябрь 2026
      });
      current = current.add(1, 'month');
    }

    // Возвращаем в обратном порядке (чтобы сверху были самые свежие месяцы)
    return months.reverse();
  }, []);

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <header className="space-y-4">
        {/* Верхняя строка: Назад и Заголовок */}
        <div className="flex items-center gap-4">
          <Link
            to={`/groups/${groupId}/trainings`}
            className="hidden text-sm text-slate-400 hover:text-slate-200 md:inline-flex"
          >
            ← Назад к сборам
          </Link>
          <h1 className="text-2xl font-bold text-slate-100">Зал славы</h1>
        </div>

        {/* Нижняя строка: Фильтры */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* Переключатель периодов */}
            <div className="flex rounded-lg border border-slate-700 bg-slate-800 p-1">
              {/* Сначала Текущий месяц */}
              <button
                onClick={() => setPeriod('current_month')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  period === 'current_month'
                    ? 'bg-green-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Текущий месяц
              </button>
              {/* Потом За всё время */}
              <button
                onClick={() => setPeriod('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  period === 'all'
                    ? 'bg-slate-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                За всё время
              </button>
            </div>

            {/* Выбор конкретного месяца */}
            <select
              value={period === 'custom_month' ? selectedMonth : ''}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setPeriod('custom_month');
              }}
              className={`rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 focus:border-green-500 focus:outline-none ${
                period === 'custom_month' ? 'ring-1 ring-green-500' : ''
              }`}
            >
              <option value="" disabled>
                Выбрать месяц...
              </option>
              {recentMonths.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="text-sm text-slate-400">Нажмите на заголовок столбца для сортировки</div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : table.getRowModel().rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          За выбранный период статистики нет. Попробуйте выбрать другой месяц.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
          <table className="w-full min-w-[650px] text-left text-sm text-slate-300 sm:text-base">
            {/* ... (код таблицы остается без изменений, как в вашем файле) ... */}
            <thead className="bg-slate-950/50 text-xs text-slate-400 uppercase sm:text-sm">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  <th className="sticky left-0 z-20 w-8 bg-slate-900 px-1 py-3 text-center font-medium shadow-[inset_-1px_0_0_var(--color-slate-800)] sm:w-10 sm:px-2 sm:py-4">
                    #
                  </th>
                  {headerGroup.headers.map((header, index) => (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`cursor-pointer px-1.5 py-3 font-medium transition-colors select-none hover:text-slate-200 sm:px-3 sm:py-4 ${
                        index === 0
                          ? 'sticky left-8 z-20 w-[90px] bg-slate-900 text-left shadow-[inset_-1px_0_0_var(--color-slate-800)] sm:left-10 sm:w-auto sm:min-w-[130px] sm:whitespace-nowrap'
                          : 'text-center'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1 ${index === 0 ? 'justify-start' : 'justify-center'}`}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {{ asc: ' 🔼', desc: ' 🔽' }[header.column.getIsSorted() as string] ?? null}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {table.getRowModel().rows.map((row, index) => (
                <tr key={row.id} className="group transition-colors hover:bg-slate-800/20">
                  <td className="sticky left-0 z-10 w-8 bg-slate-900 px-1 py-3 text-center font-medium text-slate-500 shadow-[inset_-1px_0_0_var(--color-slate-800)] group-hover:bg-slate-800/20 sm:w-10 sm:px-2 sm:py-4">
                    {index + 1}
                  </td>
                  {row.getVisibleCells().map((cell, cellIndex) => (
                    <td
                      key={cell.id}
                      className={`px-1.5 py-3 sm:px-3 sm:py-4 ${
                        cellIndex === 0
                          ? 'sticky left-8 z-10 bg-slate-900 leading-snug font-medium break-words whitespace-normal text-slate-200 shadow-[inset_-1px_0_0_var(--color-slate-800)] group-hover:bg-slate-800/20 sm:left-10 sm:break-normal sm:whitespace-nowrap'
                          : 'text-center'
                      }`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
