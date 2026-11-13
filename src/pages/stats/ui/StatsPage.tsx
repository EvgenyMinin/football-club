import { useState } from 'react';

import { Link, Navigate, useParams } from 'react-router-dom';

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';

import { useSession } from 'app/providers';

import { useGroupStats } from 'entities/player-stats';
import { getPlayerStatsColumns } from 'entities/player-stats/model/columns';

import { Skeleton } from 'shared/ui';

export const StatsPage = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const { session, loading: authLoading } = useSession();
  const { data: stats, isLoading } = useGroupStats(groupId!);

  const [sorting, setSorting] = useState<SortingState>([{ id: 'utility', desc: true }]);

  const table = useReactTable({
    data: stats || [],
    columns: getPlayerStatsColumns(groupId || ''),
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (authLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!groupId) return <Navigate to="/groups" replace />;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link
            to={`/groups/${groupId}/trainings`}
            className="text-sm text-slate-400 hover:text-slate-200"
          >
            ← Назад к тренировкам
          </Link>
          <h1 className="text-2xl font-bold text-slate-100">Зал славы</h1>
        </div>
        <div className="text-sm text-slate-400">Нажмите на заголовок столбца для сортировки</div>
      </header>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : table.getRowModel().rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
          Статистика появится после того, как будут опубликованы первые матчи.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
          <table className="w-full min-w-[650px] text-left text-sm text-slate-300 sm:text-base">
            <thead className="bg-slate-950/50 text-xs text-slate-400 uppercase sm:text-sm">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  <th className="sticky left-0 z-20 w-8 bg-slate-900 px-1 py-3 text-center font-medium shadow-[inset_-1px_0_0_rgba(30,41,59,1)] sm:w-10 sm:px-2 sm:py-4">
                    #
                  </th>
                  {headerGroup.headers.map((header, index) => (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`cursor-pointer px-1.5 py-3 font-medium transition-colors select-none hover:text-slate-200 sm:px-3 sm:py-4 ${
                        index === 0
                          ? 'sticky left-8 z-20 w-[90px] bg-slate-900 text-left shadow-[inset_-1px_0_0_rgba(30,41,59,1)] sm:left-10 sm:w-auto sm:min-w-[130px] sm:whitespace-nowrap'
                          : 'text-center'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1 ${
                          index === 0 ? 'justify-start' : 'justify-center'
                        }`}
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
                  <td className="sticky left-0 z-10 w-8 bg-slate-900 px-1 py-3 text-center font-medium text-slate-500 shadow-[inset_-1px_0_0_rgba(30,41,59,1)] group-hover:bg-slate-800/20 sm:w-10 sm:px-2 sm:py-4">
                    {index + 1}
                  </td>
                  {row.getVisibleCells().map((cell, cellIndex) => (
                    <td
                      key={cell.id}
                      className={`px-1.5 py-3 sm:px-3 sm:py-4 ${
                        cellIndex === 0
                          ? 'sticky left-8 z-10 bg-slate-900 leading-snug font-medium break-words whitespace-normal text-slate-200 shadow-[inset_-1px_0_0_rgba(30,41,59,1)] group-hover:bg-slate-800/20 sm:left-10 sm:break-normal sm:whitespace-nowrap'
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
