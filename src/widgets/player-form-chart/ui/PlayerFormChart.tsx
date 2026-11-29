import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

import type { PlayerFormPoint } from 'entities/player-stats';

import { pluralize } from 'shared/lib';

export type ChartMetric = 'utility' | 'goals' | 'assists';

const METRIC_CONFIG: Record<ChartMetric, { label: string; color: string }> = {
  utility: {
    label: 'Полезность',
    color: 'var(--chart-utility)',
  },
  goals: {
    label: 'Голы',
    color: 'var(--chart-goals)',
  },
  assists: {
    label: 'Передачи',
    color: 'var(--chart-assists)',
  },
};

interface PlayerFormChartProps {
  form: PlayerFormPoint[];
  metric: ChartMetric;
}

export const PlayerFormChart = ({ form, metric }: PlayerFormChartProps) => {
  const config = METRIC_CONFIG[metric];

  const data = form.map(({ date, ...point }) => ({
    ...point,
    name: new Date(date).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    }),
  }));

  if (data.length === 0) return null;

  const hasDenseDates = data.length > 6;
  const average = data.reduce((sum, d) => sum + d[metric], 0) / (data.length || 1);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h3 className="mb-4 text-sm font-bold tracking-wider text-slate-400 uppercase">
        {config.label} за{' '}
        {pluralize(data.length, ['последний сбор', 'последних сбора', 'последних сборов'])}
      </h3>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 8, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />

            <XAxis
              dataKey="name"
              tick={{ fill: 'var(--chart-label)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval={0}
              tickFormatter={(date: string) => date.slice(0, 5)}
              angle={hasDenseDates ? -45 : 0}
              textAnchor={hasDenseDates ? 'end' : 'middle'}
              height={hasDenseDates ? 38 : 26}
              tickMargin={6}
              padding={{ left: 6, right: 8 }}
            />

            <YAxis
              tick={{ fill: 'var(--chart-label)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={34}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const point = payload[0].payload;
                  return (
                    <div className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs shadow-xl">
                      <p className="mb-1 font-bold text-slate-200">{point.name}</p>
                      <p
                        className={
                          point[metric] > 0
                            ? 'text-green-400'
                            : point[metric] < 0
                              ? 'text-red-400'
                              : 'text-slate-400'
                        }
                      >
                        {config.label}: {point[metric] > 0 ? '+' : ''}
                        {point[metric]}
                      </p>
                      <p className="text-slate-500">
                        ⚽ {point.goals} | 🅰 {point.assists} | Матчей: {point.matches}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />

            <Line
              type="monotone"
              dataKey={metric}
              stroke={config.color}
              strokeWidth={3}
              dot={{ r: 4, fill: config.color, strokeWidth: 0 }}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />

            <ReferenceLine
              y={average}
              stroke="var(--chart-average)"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: `Среднее: ${average.toFixed(1)}`,
                position: 'insideTopRight',
                fill: 'var(--chart-average)',
                fontSize: 12,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
