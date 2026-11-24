import { Link } from 'react-router-dom';

import type { ColumnDef } from '@tanstack/react-table';

import { cn } from 'shared/lib';

import type { PlayerStatSummary } from './calcPlayerStats';

export const getPlayerStatsColumns = (groupId: string): ColumnDef<PlayerStatSummary>[] => [
  {
    accessorKey: 'name',
    header: 'Игрок',
    cell: (info) => (
      <div className="flex items-center gap-1.5">
        <Link
          to={`/groups/${groupId}/stats/${info.row.original.userId}`}
          state={{ from: 'stats' }}
          className="font-medium text-green-400 transition-colors hover:text-green-300 hover:underline"
        >
          {info.getValue() as string}
        </Link>
        {info.row.original.is_virtual && (
          <span title="Виртуальный" className="text-xs">
            👻
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: 'games',
    header: 'И',
    cell: (info) => <div className="text-center">{info.getValue() as number}</div>,
  },
  {
    accessorKey: 'wins',
    header: 'В',
    cell: (info) => <div className="text-center text-green-400">{info.getValue() as number}</div>,
  },
  {
    accessorKey: 'draws',
    header: 'Н',
    cell: (info) => <div className="text-center text-slate-300">{info.getValue() as number}</div>,
  },
  {
    accessorKey: 'losses',
    header: 'П',
    cell: (info) => <div className="text-center text-red-400">{info.getValue() as number}</div>,
  },
  {
    accessorKey: 'goals',
    header: 'Г',
    cell: (info) => (
      <div className="text-center font-bold text-green-400">{info.getValue() as number}</div>
    ),
  },
  {
    accessorKey: 'assists',
    header: 'П',
    cell: (info) => <div className="text-center text-blue-400">{info.getValue() as number}</div>,
  },
  {
    accessorKey: 'goalContributions',
    header: 'Г+П',
    cell: (info) => (
      <div className="text-center font-medium text-amber-400">{info.getValue() as number}</div>
    ),
  },
  {
    accessorKey: 'ownGoals',
    header: 'А',
    cell: (info) => {
      const val = info.getValue() as number;
      return (
        <div className={cn('text-center', val > 0 ? 'font-bold text-red-400' : 'text-slate-500')}>
          {val}
        </div>
      );
    },
  },
  {
    accessorKey: 'utility',
    header: '✨',
    sortingFn: (rowA, rowB, columnId) => {
      const utilA = rowA.getValue(columnId) as number;
      const utilB = rowB.getValue(columnId) as number;
      if (utilA !== utilB) return utilA - utilB;
      const goalsA = rowA.original.goals;
      const goalsB = rowB.original.goals;
      if (goalsA !== goalsB) return goalsA - goalsB;
      return rowA.original.assists - rowB.original.assists;
    },
    cell: (info) => {
      const val = info.getValue() as number;
      return (
        <div className="text-center">
          <span
            className={cn(
              'font-bold',
              val > 0 ? 'text-purple-400' : val < 0 ? 'text-red-400' : 'text-slate-400',
            )}
          >
            {val > 0 ? '+' : ''}
            {val}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'winRate',
    header: '% Побед',
    cell: (info) => <div className="text-center text-slate-300">{info.getValue() as number}%</div>,
  },
];
