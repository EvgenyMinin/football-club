import { createContext } from 'react';

export const AppUpdateContext = createContext<{
  needRefresh: boolean;
  checkWorker: () => void;
  applyUpdate: () => void;
}>({
  needRefresh: false,
  checkWorker: () => undefined,
  applyUpdate: () => window.location.reload(),
});
