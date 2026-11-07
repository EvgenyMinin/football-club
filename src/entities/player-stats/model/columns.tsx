import { createColumnHelper } from '@tanstack/react-table';

import { cn } from 'shared/lib';

import type { PlayerStatSummary } from './calcPlayerStats';

const columnHelper = createColumnHelper<PlayerStatSummary>();

export const playerStatsColumns = [
  columnHelper.accessor('name', {
    header: 'Игрок',
    cell: (info) => <span className="font-medium text-slate-100">{info.getValue()}</span>,
  }),
  columnHelper.accessor('games', {
    header: 'И',
    cell: (info) => <div className="text-center">{info.getValue()}</div>,
  }),
  columnHelper.accessor('goals', {
    header: 'Г',
    cell: (info) => <div className="text-center font-bold text-green-400">{info.getValue()}</div>,
  }),
  columnHelper.accessor('assists', {
    header: 'П',
    cell: (info) => <div className="text-center text-blue-400">{info.getValue()}</div>,
  }),
  columnHelper.accessor('utility', {
    header: '✨',
    cell: (info) => {
      const val = info.getValue();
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
  }),
  columnHelper.accessor('winRate', {
    header: '% Побед',
    cell: (info) => <div className="text-center text-slate-300">{info.getValue()}%</div>,
  }),
];
