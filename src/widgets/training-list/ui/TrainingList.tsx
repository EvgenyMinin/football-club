import type { TrainingRow } from 'shared/api/database.types';

import { TrainingCard } from './TrainingCard';

export const TrainingList = ({
  trainings,
  emptyText,
}: {
  trainings: TrainingRow[];
  emptyText?: string;
}) => {
  if (!trainings.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
        {emptyText || 'Список пуст'}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {trainings.map((training) => (
        <TrainingCard key={training.id} training={training} />
      ))}
    </div>
  );
};
