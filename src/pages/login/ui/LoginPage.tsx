import { useState } from 'react';

import { Navigate } from 'react-router-dom';

import { useSession } from 'app/providers';

import { SignInForm } from 'features/auth/sign-in';
import { SignUpForm } from 'features/auth/sign-up';

import { Button } from 'shared/ui';

type Mode = 'signin' | 'signup';

export const LoginPage = () => {
  const { session, loading } = useSession();
  const [mode, setMode] = useState<Mode>('signin');

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Загрузка…
      </div>
    );
  }
  if (session) return <Navigate to="/groups" replace />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <h1 className="text-center text-2xl font-bold text-slate-100">
          ⚽ Футбольный клуб
        </h1>

        {mode === 'signin' ? (
          <div className="space-y-4">
            <SignInForm />
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setMode('signup')}
            >
              Зарегистрироваться
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <SignUpForm />
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setMode('signin')}
            >
              У меня есть аккаунт
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
