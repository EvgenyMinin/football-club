import { Link, Navigate, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { MatchEditor } from 'features/match/edit-match';

import { useGroupRole } from 'entities/group';
import { useMatches } from 'entities/match';
import { useTraining } from 'entities/training';

import { Skeleton } from 'shared/ui';

import { MatchTimer } from './MatchTimer';

export const MatchDetailPage = () => {
  const { groupId, trainingId, matchId } = useParams<{
    groupId: string;
    trainingId: string;
    matchId: string;
  }>();
  const { session, loading: authLoading } = useSession();

  const { data: training, isLoading: trainingLoading } = useTraining(trainingId!);
  const { data: matches, isLoading: matchesLoading } = useMatches(trainingId!);
  const { canManageTeams } = useGroupRole(training?.group_id, session?.user.id);

  if (authLoading || trainingLoading || matchesLoading)
    return <Skeleton className="m-8 h-96 w-full" />;
  if (!session) return <Navigate to="/login" replace />;
  if (!training) return <div className="p-8">Сбор не найден</div>;

  const match = matches?.find((m) => m.id === matchId);

  if (!match) return <div className="p-8">Матч не найден</div>;

  const showTimer = canManageTeams && !training.is_completed && !match.is_published;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="flex items-center gap-4">
        <Link
          to={`/groups/${groupId}/trainings/${trainingId}`}
          state={{ activeTab: 'matches' }}
          className="text-sm text-slate-400 hover:text-slate-200"
        >
          ← Назад к сбору
        </Link>
        <h1 className="text-2xl font-bold text-slate-100">
          {canManageTeams && !match.is_published ? 'Редактирование матча' : 'Матч'}
        </h1>
      </header>

      {canManageTeams || match.is_published ? (
        <MatchEditor
          key={match.id}
          match={match}
          training={training}
          canEdit={canManageTeams}
          afterScore={showTimer && <MatchTimer matchId={match.id} />}
        />
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-center text-slate-400">
          Вносить статистику могут капитан, админ и владелец группы.
        </div>
      )}
    </div>
  );
};
