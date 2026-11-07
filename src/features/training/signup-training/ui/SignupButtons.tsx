import { useSession } from 'app/providers';

import type { SignupStatus } from 'shared/api/database.types';
import { Button } from 'shared/ui';

import { useSignupTraining } from '../model/useSignupTraining';

interface SignupButtonsProps {
  trainingId: string;
  currentStatus: SignupStatus | null;
  isFull: boolean;
}

export const SignupButtons = ({ trainingId, currentStatus, isFull }: SignupButtonsProps) => {
  const { session } = useSession();
  const signup = useSignupTraining(trainingId);

  if (!session) return null;

  const handleSignup = (status: SignupStatus) => {
    signup.mutate({ userId: session.user.id, status });
  };

  const isGoing = currentStatus === 'going';
  const isMaybe = currentStatus === 'maybe';
  const isNo = currentStatus === 'no' || currentStatus === null;

  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        variant={isGoing ? 'primary' : 'secondary'}
        onClick={() => handleSignup('going')}
        isLoading={signup.isPending && signup.variables?.status === 'going'}
        disabled={signup.isPending || (isFull && !isGoing)}
        className={`col-span-2 ${isGoing ? 'ring-2 ring-green-400' : ''}`}
      >
        {isGoing ? '✅ Я иду' : isFull ? 'Мест нет' : 'Я иду'}
      </Button>

      <Button
        variant={isMaybe ? 'primary' : 'secondary'}
        onClick={() => handleSignup('maybe')}
        isLoading={signup.isPending && signup.variables?.status === 'maybe'}
        disabled={signup.isPending}
        className={isMaybe ? 'ring-2 ring-green-400' : ''}
      >
        Не знаю
      </Button>

      <Button
        variant={isNo && !isMaybe && !isGoing ? 'danger' : 'secondary'}
        onClick={() => handleSignup('no')}
        isLoading={signup.isPending && signup.variables?.status === 'no'}
        disabled={signup.isPending || isNo}
      >
        ❌ Не иду
      </Button>
    </div>
  );
};
