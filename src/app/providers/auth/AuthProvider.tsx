import { useEffect, useState, type ReactNode } from 'react';

import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';

import { qk } from 'shared/api/queryKeys';
import { supabase } from 'shared/api/supabase';

import { AuthContext } from './context';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      qc.invalidateQueries({ queryKey: qk.user.all });
      qc.invalidateQueries({ queryKey: qk.group.all });
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [qc]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-700 border-t-green-500" />
      </div>
    );
  }

  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>;
};
