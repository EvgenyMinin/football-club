import { useEffect, useState } from 'react';

import { matchTimerKey } from 'entities/match/model/matchTimer';

import { Button } from 'shared/ui';

type TimerState = {
  minutes: number;
  startedAt: number | null;
  stoppedAt: number | null;
  pausedMs?: number;
};

const defaultTimer: TimerState = { minutes: 7, startedAt: null, stoppedAt: null };

const loadTimer = (matchId: string): TimerState => {
  try {
    const saved = localStorage.getItem(matchTimerKey(matchId));
    return saved ? (JSON.parse(saved) as TimerState) : defaultTimer;
  } catch {
    return defaultTimer;
  }
};

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const MatchTimer = ({ matchId }: { matchId: string }) => {
  const [timer, setTimer] = useState(() => loadTimer(matchId));
  const [now, setNow] = useState(Date.now);
  const [storageError, setStorageError] = useState(false);
  const { minutes, startedAt, stoppedAt, pausedMs = 0 } = timer;
  const running = startedAt !== null && stoppedAt === null;

  useEffect(() => {
    if (!running) return;

    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);

  const saveTimer = (next: TimerState) => {
    setTimer(next);
    try {
      localStorage.setItem(matchTimerKey(matchId), JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  const start = () => {
    const timestamp = Date.now();
    setNow(timestamp);
    saveTimer({ ...timer, startedAt: timestamp });
  };

  const resume = () => {
    if (stoppedAt === null) return;

    const timestamp = Date.now();
    setNow(timestamp);
    saveTimer({
      ...timer,
      stoppedAt: null,
      pausedMs: pausedMs + Math.max(0, timestamp - stoppedAt),
    });
  };

  const elapsed =
    startedAt === null
      ? 0
      : Math.max(0, Math.floor(((stoppedAt ?? now) - startedAt - pausedMs) / 1000));
  const remaining = minutes * 60 - elapsed;

  const overtime = remaining <= 0;
  const progress = Math.max(0, remaining) / (minutes * 60);

  return (
    <section
      aria-label="Таймер матча"
      className="space-y-4 rounded-2xl border border-slate-700/70 bg-slate-900 p-4 shadow-sm sm:p-5"
    >
      <div className="rounded-xl border border-slate-700/60 bg-gradient-to-b from-slate-800 to-slate-950 px-4 py-5 text-center">
        <h2 className="text-sm font-medium text-slate-300">Таймер матча</h2>
        <p
          role="timer"
          className={`mt-2 text-5xl leading-none font-bold tracking-tight tabular-nums sm:text-6xl ${overtime ? 'text-amber-400' : 'text-slate-100'}`}
        >
          {`${remaining < 0 ? '+' : ''}${formatTime(Math.abs(remaining))}`}
        </p>
        <div
          aria-hidden="true"
          className={`mx-auto mt-5 h-1 max-w-56 overflow-hidden rounded-full ${overtime ? 'bg-amber-400/40' : 'bg-slate-700'}`}
        >
          <div
            className="h-full rounded-full bg-green-400 motion-safe:transition-[width]"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      {startedAt === null ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_2fr]">
          <Button
            variant="secondary"
            className="px-2 text-sm"
            disabled={minutes <= 1}
            onClick={() => saveTimer({ ...timer, minutes: minutes - 1 })}
          >
            −1 мин
          </Button>
          <Button
            variant="secondary"
            className="px-2 text-sm"
            onClick={() => saveTimer({ ...timer, minutes: minutes + 1 })}
          >
            +1 мин
          </Button>
          <Button className="col-span-2 sm:col-span-1" onClick={start}>
            Старт
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-[2fr_1fr] gap-2">
          {running ? (
            <Button onClick={() => saveTimer({ ...timer, stoppedAt: Date.now() })}>Пауза</Button>
          ) : (
            <Button onClick={resume}>Продолжить</Button>
          )}
          <Button
            variant="secondary"
            className="px-2"
            onClick={() => saveTimer({ ...defaultTimer, minutes })}
          >
            Сброс
          </Button>
        </div>
      )}
      {storageError && (
        <p role="alert" className="text-sm text-red-400">
          Браузер не смог сохранить таймер.
        </p>
      )}
    </section>
  );
};
