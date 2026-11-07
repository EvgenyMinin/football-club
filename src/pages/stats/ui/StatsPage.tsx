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

  // По умолчанию сортируем по полезности (по убыванию)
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
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link
            to={`/groups/${groupId}/trainings`}
            className="text-sm text-slate-400 hover:text-slate-200"
          >
            ← Назад к тренировкам
          </Link>
          <h1 className="text-2xl font-bold text-slate-100">Статистика игроков</h1>
        </div>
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
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/50 text-xs text-slate-400 uppercase">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  <th className="w-12 px-4 py-4 text-center font-medium">#</th>
                  {headerGroup.headers.map((header, index) => (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`cursor-pointer px-2 py-4 font-medium transition-colors select-none hover:text-slate-200 ${
                        index === 0 ? 'text-left' : 'text-center'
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
                <tr key={row.id} className="transition-colors hover:bg-slate-800/20">
                  <td className="px-4 py-4 text-center font-medium text-slate-500">{index + 1}</td>
                  {row.getVisibleCells().map((cell, cellIndex) => (
                    <td
                      key={cell.id}
                      className={`px-2 py-4 ${cellIndex === 0 ? 'text-left' : 'text-center'}`}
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
