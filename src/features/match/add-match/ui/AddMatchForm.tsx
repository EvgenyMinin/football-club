import { useState } from 'react';

import type { MatchTeam, TeamKey, TrainingRow } from 'shared/api/database.types';
import { Button } from 'shared/ui';

import { useAddMatch } from '../model/useAddMatch';

export const AddMatchForm = ({ training }: { training: TrainingRow }) => {
  const allTeams: TeamKey[] = ['A', 'B', 'C', 'D'];

  // Стейт для отображения формы
  const [isOpen, setIsOpen] = useState(false);

  const activeTeams = allTeams.slice(0, training.team_count).map((key) => {
    const nameKey = `team_${key.toLowerCase()}_name` as keyof TrainingRow;
    return {
      key,
      name: (training[nameKey] as string) || `Команда ${key}`,
    };
  });

  const [teamA, setTeamA] = useState<MatchTeam>(activeTeams[0].key);
  const [teamB, setTeamB] = useState<MatchTeam>(activeTeams[1].key);

  const addMatch = useAddMatch(training.id);

  const handleAdd = () => {
    if (teamA === teamB) return;
    addMatch.mutate(
      { teamA, teamB },
      {
        onSuccess: () => {
          setIsOpen(false); // Закрываем форму после успешного добавления
        },
      },
    );
  };

  // Если форма закрыта, показываем только кнопку
  if (!isOpen) {
    return (
      <Button variant="secondary" onClick={() => setIsOpen(true)} className="w-full sm:w-auto">
        + Добавить матч
      </Button>
    );
  }

  // Если форма открыта, показываем поля и кнопки
  return (
    <div className="animate-in fade-in slide-in-from-top-2 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1 space-y-1">
          <label htmlFor="team-a" className="text-xs text-slate-400">
            Команда 1
          </label>
          <select
            id="team-a"
            value={teamA}
            onChange={(e) => setTeamA(e.target.value as MatchTeam)}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-base text-slate-100"
          >
            {activeTeams.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 space-y-1">
          <label htmlFor="team-b" className="text-xs text-slate-400">
            Команда 2
          </label>
          <select
            id="team-b"
            value={teamB}
            onChange={(e) => setTeamB(e.target.value as MatchTeam)}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-base text-slate-100"
          >
            {activeTeams.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          onClick={handleAdd}
          isLoading={addMatch.isPending}
          disabled={teamA === teamB}
          className="flex-1"
        >
          Добавить
        </Button>
        <Button
          variant="secondary"
          onClick={() => setIsOpen(false)}
          className="flex-1"
          disabled={addMatch.isPending}
        >
          Отмена
        </Button>
      </div>
    </div>
  );
};
