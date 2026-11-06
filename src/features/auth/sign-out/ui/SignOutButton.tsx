import { Button } from 'shared/ui';

import { useSignOut } from '../model/useSignOut';

export const SignOutButton = () => {
  const signOut = useSignOut();
  return (
    <Button
      variant="secondary"
      onClick={() => signOut.mutate()}
      disabled={signOut.isPending}
    >
      Выйти
    </Button>
  );
};
