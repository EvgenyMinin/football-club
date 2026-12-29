import { Link, Outlet, useLocation, useParams } from 'react-router-dom';

import { useSession } from 'app/providers';

import { useGroupRole } from 'entities/group';

import { useGroupRealtime } from 'shared/api/useGroupRealtime';
import { cn } from 'shared/lib';
import { ScrollLayout } from 'shared/ui';

import { ThemeToggle } from './ThemeToggle';

const connections = {
  connecting: ['Связь…', 'Подключаемся к обновлениям', 'text-slate-400'],
  live: ['Онлайн', 'Счёт и состав обновляются в реальном времени', 'text-green-400'],
  fallback: ['Раз в 15 с', 'Связь прервалась. Обновляем данные каждые 15 секунд', 'text-amber-400'],
  offline: ['Нет сети', 'Данные могут устареть', 'text-red-400'],
} as const;

export function GroupLayout() {
  const { groupId } = useParams();
  const { pathname } = useLocation();
  const { session } = useSession();
  const { role, isAdmin } = useGroupRole(groupId, session?.user.id);
  const connection = useGroupRealtime(role && session ? groupId : undefined);

  const [label, hint, color] = connections[connection];
  const showNavigation = Boolean(groupId && role);

  const base = `/groups/${groupId}`;
  const trainings = `${base}/trainings`;
  const history = `${trainings}/history`;
  const stats = `${base}/stats`;
  const profile = session ? `${stats}/${session.user.id}` : undefined;
  const members = `${base}/members`;
  const players = `${base}/players`;
  const active =
    pathname === history
      ? history
      : pathname.startsWith(`${base}/trainings`)
        ? trainings
        : pathname.startsWith(stats) && pathname !== profile
          ? stats
          : pathname;
  const links = [
    { to: trainings, icon: '⚽', label: 'Сборы' },
    { to: history, icon: '📜', label: 'История' },
    { to: stats, icon: '🏆', label: 'Зал славы' },
  ];
  if (isAdmin)
    links.push({ to: members, icon: '⚙', label: role === 'owner' ? 'Настройки' : 'Роли' });
  if (isAdmin) links.push({ to: players, icon: '👥', label: 'Игроки' });

  return (
    <ScrollLayout
      scrollKey={pathname}
      header={
        showNavigation &&
        profile && (
          <header className="z-30 shrink-0 border-b border-slate-800 bg-slate-900 pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
              <Link
                to="/groups"
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <span aria-hidden="true">←</span>
                <span className="hidden min-[381px]:inline">Все группы</span>
                <span className="min-[381px]:hidden">Группы</span>
              </Link>
              <span
                role="status"
                title={hint}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 text-xs font-medium',
                  color,
                )}
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                <span className={connection === 'live' ? 'max-[380px]:sr-only' : undefined}>
                  {label}
                </span>
              </span>
              <div className="flex items-center gap-2 max-[380px]:gap-0">
                <Link
                  to={profile}
                  aria-current={pathname === profile ? 'page' : undefined}
                  className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-slate-100 hover:bg-slate-800 aria-[current=page]:bg-green-900/30 aria-[current=page]:text-green-300"
                >
                  <span className="hidden min-[381px]:inline">Мой профиль</span>
                  <span className="min-[381px]:hidden">Профиль</span>
                </Link>
                <ThemeToggle />
              </div>
            </div>
          </header>
        )
      }
      footer={
        showNavigation && (
          <nav
            aria-label="Разделы группы"
            className="z-30 flex shrink-0 border-t border-slate-800 bg-slate-900 px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
          >
            {links.map(({ to, icon, label }) => (
              <Link
                key={to}
                to={to}
                aria-current={active === to ? 'page' : undefined}
                className={cn(
                  'my-1 flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-xs leading-tight font-medium',
                  active === to
                    ? 'bg-green-900/30 text-green-300'
                    : 'text-slate-400 hover:bg-slate-800',
                )}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {icon}
                </span>
                {label}
              </Link>
            ))}
          </nav>
        )
      }
    >
      <Outlet />
    </ScrollLayout>
  );
}
