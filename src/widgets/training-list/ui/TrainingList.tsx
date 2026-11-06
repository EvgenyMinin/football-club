import type { TrainingRow } from 'shared/api/database.types';

import { TrainingCard } from './TrainingCard';

export const TrainingList = ({ trainings }: { trainings: TrainingRow[] }) => {
  if (!trainings.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
        Пока нет тренировок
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
