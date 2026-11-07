import { createColumnHelper } from '@tanstack/react-table';

import type { TeamStanding } from 'entities/standings';

const columnHelper = createColumnHelper<TeamStanding>();

export const standingsColumns = [
  columnHelper.accessor('name', {
    header: 'Команда',
    cell: (info) => <span className="font-medium text-slate-100">{info.getValue()}</span>,
  }),
  columnHelper.accessor('played', {
    header: 'И',
    cell: (info) => <div className="text-center">{info.getValue()}</div>,
  }),
  columnHelper.accessor('won', {
    header: 'В',
    cell: (info) => <div className="text-center text-green-400">{info.getValue()}</div>,
  }),
  columnHelper.accessor('drawn', {
    header: 'Н',
    cell: (info) => <div className="text-center">{info.getValue()}</div>,
  }),
  columnHelper.accessor('lost', {
    header: 'П',
    cell: (info) => <div className="text-center text-red-400">{info.getValue()}</div>,
  }),
  columnHelper.accessor('goalsFor', {
    header: 'ГЗ',
    cell: (info) => <div className="text-center">{info.getValue()}</div>,
  }),
  columnHelper.accessor('goalsAgainst', {
    header: 'ГП',
    cell: (info) => <div className="text-center">{info.getValue()}</div>,
  }),
  columnHelper.accessor('goalDiff', {
    header: 'РГ',
    cell: (info) => {
      const val = info.getValue();
      return <div className="text-center">{val > 0 ? `+${val}` : val}</div>;
    },
  }),
  columnHelper.accessor('points', {
    header: 'О',
    cell: (info) => (
      <div className="text-center text-base font-bold text-slate-100">{info.getValue()}</div>
    ),
  }),
];
