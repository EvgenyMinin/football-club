import { useContext } from 'react';

import { AuthContext, type AuthContextValue } from './context';

export const useSession = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useSession must be used within AuthProvider');
  return ctx;
};
