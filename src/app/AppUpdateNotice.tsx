import { useEffect, useRef, type ReactNode } from 'react';

import { useRegisterSW } from 'virtual:pwa-register/react';

import { Button } from 'shared/ui';

import { AppUpdateContext } from './appUpdateContext';

export const AppUpdateNotice = ({ children }: { children: ReactNode }) => {
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, workerRegistration) {
      registration.current = workerRegistration;
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        // A failed check will be retried on the next interval or visibility change.
        void registration.current?.update().catch(() => undefined);
      }
    };

    const interval = window.setInterval(checkForUpdate, 60_000);
    document.addEventListener('visibilitychange', checkForUpdate);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', checkForUpdate);
    };
  }, []);

  const checkWorker = () => {
    void registration.current?.update().catch(() => undefined);
  };

  const applyUpdate = async () => {
    if (needRefresh) {
      await updateServiceWorker();
      return;
    }

    const workerRegistration = registration.current;
    try {
      await workerRegistration?.update();
    } catch {
      window.location.reload();
      return;
    }

    const worker = workerRegistration?.waiting ?? workerRegistration?.installing;
    if (!worker) {
      window.location.reload();
      return;
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    const activate = () => {
      if (worker.state === 'installed') worker.postMessage({ type: 'SKIP_WAITING' });
      if (worker.state === 'redundant') window.location.reload();
    };
    worker.addEventListener('statechange', activate);
    activate();
  };

  return (
    <AppUpdateContext.Provider
      value={{ needRefresh, checkWorker, applyUpdate: () => void applyUpdate() }}
    >
      {children}
      {needRefresh && (
        <aside className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3 text-slate-100 shadow-lg">
          <p role="status" className="text-sm font-medium">
            Доступна новая версия
          </p>
          <Button onClick={() => void applyUpdate()}>Обновить</Button>
        </aside>
      )}
    </AppUpdateContext.Provider>
  );
};
