import { useContext, useState } from 'react';

import { ConfirmModal } from 'shared/ui';

import { AppUpdateContext } from './appUpdateContext';

declare const __APP_BUILD__: { version: string; revision: string };

type Status = 'closed' | 'checking' | 'current' | 'available' | 'error';

export const AppVersion = () => {
  const { needRefresh, checkWorker, applyUpdate } = useContext(AppUpdateContext);
  const [status, setStatus] = useState<Status>('closed');

  const checkVersion = async () => {
    setStatus('checking');
    checkWorker();

    try {
      const response = await fetch(`${import.meta.env.BASE_URL}app-version.json`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error('Version check failed');

      const deployedBuild = await response.json();
      if (typeof deployedBuild?.revision !== 'string') throw new Error('Invalid build metadata');

      setStatus(deployedBuild.revision === __APP_BUILD__.revision ? 'current' : 'available');
    } catch {
      setStatus('error');
    }
  };

  const updateAvailable = needRefresh || status === 'available';
  const checking = status === 'checking';
  const message = {
    closed: '',
    checking: 'Проверяем наличие обновлений…',
    current: 'У вас актуальная версия.',
    available: 'Доступна новая версия приложения.',
    error: 'Не удалось проверить версию. Попробуйте ещё раз.',
  }[updateAvailable ? 'available' : status];

  return (
    <>
      <button
        type="button"
        onClick={() => void checkVersion()}
        className="mx-auto block min-h-11 rounded-lg px-3 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:ring-2 focus-visible:ring-green-500"
      >
        Версия {__APP_BUILD__.version}
      </button>
      <ConfirmModal
        isOpen={status !== 'closed'}
        onClose={() => setStatus('closed')}
        onConfirm={updateAvailable ? applyUpdate : () => setStatus('closed')}
        title={`Версия ${__APP_BUILD__.version}`}
        message={message}
        variant="primary"
        confirmText={updateAvailable ? 'Обновить' : 'Закрыть'}
        cancelText="Позже"
        hideCancel={!updateAvailable}
        isLoading={checking}
      />
    </>
  );
};
