import { useMemo, useState } from 'react';

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';

import { calcStandings } from 'entities/standings';

import type { MatchRow, PlayerMatchStatsRow, TrainingRow } from 'shared/api/database.types';

import { standingsColumns } from '../model/columns';

export const StandingsTable = ({
  training,
  matches,
  stats,
}: {
  training: TrainingRow;
  matches: MatchRow[];
  stats: PlayerMatchStatsRow[];
}) => {
  const standings = useMemo(
    () => calcStandings(training, matches, stats),
    [training, matches, stats],
  );
  const hasPublishedMatches = matches.some((m) => m.is_published);

  // Сортируем по очкам, затем по разнице, затем по забитым
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'points', desc: true },
    { id: 'goalDiff', desc: true },
    { id: 'goalsFor', desc: true },
  ]);

  const table = useReactTable({
    data: standings,
    columns: standingsColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (!hasPublishedMatches) {
    return null;
  }

  return (
    <div className="space-y-4 border-t border-slate-800 pt-8">
      <h2 className="text-xl font-bold text-slate-100">Турнирная таблица</h2>

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-950/50 text-xs text-slate-400 uppercase">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header, index) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={`cursor-pointer px-3 py-3 font-medium transition-colors select-none hover:text-slate-200 ${
                      index === 0 ? 'w-full text-left' : 'text-center'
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
              <tr key={row.id} className="hover:bg-slate-800/20">
                {row.getVisibleCells().map((cell, cellIndex) => (
                  <td
                    key={cell.id}
                    className={`px-3 py-3 ${cellIndex === 0 ? 'text-left' : 'text-center'}`}
                  >
                    {cellIndex === 0 ? (
                      <div className="flex items-center gap-2 font-medium text-slate-200">
                        <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-xs text-slate-400">
                          {index + 1}
                        </span>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    ) : (
                      flexRender(cell.column.columnDef.cell, cell.getContext())
                    )}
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
