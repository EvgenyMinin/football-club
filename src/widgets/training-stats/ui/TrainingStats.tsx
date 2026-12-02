import { useMemo, useState } from 'react';

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';

import { useTrainingStats } from 'entities/match';
import { calcPlayerStats, calcTrainingPlacementBonuses } from 'entities/player-stats';
import { getPlayerStatsColumns } from 'entities/player-stats/model/columns';
import { useSignups } from 'entities/signup';

import type { MatchRow, TrainingRow } from 'shared/api/database.types';
import { Skeleton } from 'shared/ui';

export const TrainingStats = ({
  training,
  matches,
}: {
  training: TrainingRow;
  matches: MatchRow[];
}) => {
  const { data: stats, isLoading: statsLoading } = useTrainingStats(training.id);
  const { data: signups, isLoading: signupsLoading } = useSignups(training.id);

  const [sorting, setSorting] = useState<SortingState>([{ id: 'utility', desc: true }]);

  const tableData = useMemo(() => {
    if (!matches || !stats || !signups) return [];

    const publishedMatches = matches.filter((m) => m.is_published);
    if (publishedMatches.length === 0) return [];

    const members = signups
      .filter((s) => s.status === 'going' && s.team)
      .map((s) => ({
        user_id: s.user_id,
        name: s.profile?.name || 'Игрок',
        is_virtual: s.profile?.is_virtual ?? false,
      }));

    const publishedMatchIds = publishedMatches.map((m) => m.id);
    const relevantStats = stats.filter((s) => publishedMatchIds.includes(s.match_id));

    const bonuses = calcTrainingPlacementBonuses(training, publishedMatches, relevantStats);
    return calcPlayerStats(members, publishedMatches, relevantStats).map((player) => ({
      ...player,
      utility: player.utility + (bonuses.get(player.userId) ?? 0),
    }));
  }, [training, matches, stats, signups]);

  const table = useReactTable({
    data: tableData,
    columns: getPlayerStatsColumns(training.group_id),
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (statsLoading || signupsLoading) return <Skeleton className="h-64 w-full" />;
  if (tableData.length === 0) return null;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-100">Статистика за этот сбор</h2>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full min-w-[650px] text-left text-sm text-slate-300 sm:text-base">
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
                        ? // На sm и выше ширина становится auto (подстраивается под контент), добавляем nowrap для заголовка
                          'sticky left-8 z-20 w-[90px] bg-slate-900 text-left shadow-[inset_-1px_0_0_var(--color-slate-800)] sm:left-10 sm:w-auto sm:min-w-[130px] sm:whitespace-nowrap'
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
                <td className="sticky left-0 z-10 w-8 bg-slate-900 px-1 py-3 text-center font-medium text-slate-500 shadow-[inset_-1px_0_0_var(--color-slate-800)] group-hover:bg-slate-800/20 sm:w-10 sm:px-2 sm:py-4">
                  {index + 1}
                </td>
                {row.getVisibleCells().map((cell, cellIndex) => (
                  <td
                    key={cell.id}
                    className={`px-1.5 py-3 sm:px-3 sm:py-4 ${
                      cellIndex === 0
                        ? // На мобильных переносим строки, на десктопе (sm:whitespace-nowrap) — нет
                          'sticky left-8 z-10 bg-slate-900 leading-snug font-medium break-words whitespace-normal text-slate-200 shadow-[inset_-1px_0_0_var(--color-slate-800)] group-hover:bg-slate-800/20 sm:left-10 sm:break-normal sm:whitespace-nowrap'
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
    </div>
  );
};
