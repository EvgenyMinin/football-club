import { useEffect, useRef, useState, type RefObject } from 'react';

import { useQueryClient } from '@tanstack/react-query';

const threshold = 82;

export function PullToRefresh({ area }: { area: RefObject<HTMLElement | null> }) {
  const client = useQueryClient();
  const [distance, setDistance] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const errorTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const element = area.current;
    if (!element) return;

    let start: { x: number; y: number } | undefined;
    let pull = 0;
    let busy = false;
    let disposed = false;

    const reset = () => {
      start = undefined;
      pull = 0;
      setDistance(0);
    };

    const begin = (event: TouchEvent) => {
      reset();
      if (busy || element.scrollTop > 0 || event.touches.length !== 1) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('input, textarea, select, [contenteditable], [role="dialog"], .fixed'))
        return;
      if (target.closest('.app-scroll') !== element) return;

      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
    };

    const move = (event: TouchEvent) => {
      if (!start) return;
      if (event.touches.length !== 1 || element.scrollTop > 0) return reset();
      const touch = event.touches[0];
      const dy = touch.clientY - start.y;
      if (dy < 0 || Math.abs(touch.clientX - start.x) > dy) return reset();
      if (dy < 6 && !pull) return;
      if (event.cancelable) event.preventDefault();
      pull = dy;
      setDistance(Math.min(dy, threshold + 26));
    };

    const finish = async () => {
      const ready = pull >= threshold;
      reset();
      if (!ready || busy) return;
      busy = true;
      window.clearTimeout(errorTimer.current);
      setStatus('loading');
      try {
        if (!navigator.onLine) throw new Error('Offline');
        await client.refetchQueries({ type: 'active' }, { throwOnError: true });
        if (!disposed) setStatus('idle');
      } catch {
        if (disposed) return;
        setStatus('error');
        errorTimer.current = window.setTimeout(() => setStatus('idle'), 2400);
      } finally {
        busy = false;
      }
    };

    element.addEventListener('touchstart', begin, { passive: true });
    element.addEventListener('touchmove', move, { passive: false });
    element.addEventListener('touchend', finish);
    element.addEventListener('touchcancel', reset);
    return () => {
      disposed = true;
      window.clearTimeout(errorTimer.current);
      element.removeEventListener('touchstart', begin);
      element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', finish);
      element.removeEventListener('touchcancel', reset);
    };
  }, [area, client]);

  if (!distance && status === 'idle') return null;

  const ready = distance >= threshold;
  const offset = status === 'idle' ? Math.round(distance * 0.65) - 42 : 12;
  return (
    <div className="pointer-events-none sticky top-0 z-40 flex h-0 justify-center" role="status">
      <div
        className="flex h-9 items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-100 shadow-lg"
        style={{ transform: `translateY(${offset}px)` }}
      >
        {status === 'error' ? (
          <span className="text-red-400">Не удалось обновить</span>
        ) : status === 'loading' ? (
          <>
            <span className="size-4 animate-spin rounded-full border-2 border-green-400 border-t-transparent" />
            Обновляем…
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={`text-lg text-green-400 transition-transform ${ready ? 'rotate-180' : ''}`}
            >
              ↓
            </span>
            {ready ? 'Отпустите для обновления' : 'Потяните вниз'}
          </>
        )}
      </div>
    </div>
  );
}
