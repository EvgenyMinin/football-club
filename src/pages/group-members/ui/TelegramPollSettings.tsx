import { useState } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PollSchedule } from 'shared/api/database.types';
import { qk } from 'shared/api/queryKeys';
import { supabase } from 'shared/api/supabase';
import { cn } from 'shared/lib';
import { Button, Skeleton } from 'shared/ui';

import { PollScheduleForm } from './PollScheduleForm';

const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const telegramPolls = async (groupId: string, enabled?: boolean) => {
  const { data, error } = await supabase.rpc('telegram_poll_schedule', {
    p_group_id: groupId,
    p_enabled: enabled,
  });
  if (error) throw error;
  return data;
};

export const TelegramPollSettings = ({ groupId }: { groupId: string }) => {
  const client = useQueryClient();
  const [draft, setDraft] = useState<PollSchedule | null>(null);
  const [saved, setSaved] = useState(false);
  const queryKey = qk.group.telegramPolls(groupId);
  const settings = useQuery({
    queryKey,
    queryFn: () => telegramPolls(groupId),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const save = useMutation({
    mutationFn: (enabled: boolean) => telegramPolls(groupId, enabled),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: (value) => client.setQueryData(queryKey, value),
    onError: () => client.invalidateQueries({ queryKey }),
  });
  const config = settings.data;
  const enabled = config?.enabled;

  return (
    <section aria-label="Telegram" className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center gap-3">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10 shrink-0">
          <circle cx="12" cy="12" r="12" fill="#229ED9" />
          <path
            fill="white"
            d="M5 11.6 18 6.5q1-.4.8.8l-2.1 10.1q-.2 1-1.2.4l-5-3.6 5-4.7q.5-.5-.2-.2l-6.5 4-3.7-1q-1-.3-.1-.7Z"
          />
        </svg>
        <div className="flex-1">
          <h2 className="font-semibold text-slate-100">Telegram</h2>
          <p className="text-sm text-slate-300">Опросы о сборах</p>
        </div>
        {config?.chat && !draft && !settings.isError && (
          <button
            type="button"
            role="switch"
            aria-label="Автоматически отправлять опросы о сборах в Telegram"
            aria-checked={enabled}
            disabled={save.isPending || settings.isFetching}
            onClick={() => {
              setSaved(false);
              save.mutate(!enabled);
            }}
            className="flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium focus-visible:ring-2 focus-visible:ring-green-400 disabled:opacity-60"
          >
            <span className={enabled ? 'text-green-400' : 'text-slate-400'}>
              {save.isPending ? 'Сохраняем…' : enabled ? 'Вкл' : 'Выкл'}
            </span>
            <span
              className={cn(
                'flex h-7 w-12 items-center rounded-full p-1 transition-colors',
                enabled ? 'bg-green-600' : 'bg-slate-600',
              )}
            >
              <span
                className={cn(
                  'size-5 rounded-full bg-white shadow-sm transition-transform',
                  enabled && 'translate-x-5',
                )}
              />
            </span>
          </button>
        )}
      </div>
      <div className="mt-3 border-t border-slate-800 pt-3 text-sm text-slate-400">
        {draft ? (
          <PollScheduleForm
            initial={draft}
            groupId={groupId}
            onClose={(success) => {
              setDraft(null);
              setSaved(success);
              void settings.refetch();
            }}
          />
        ) : settings.isPending ? (
          <Skeleton className="h-5 w-48" />
        ) : settings.isError ? (
          <p>
            Не удалось загрузить настройки.{' '}
            <button
              type="button"
              className="text-green-400 underline"
              onClick={() => void settings.refetch()}
            >
              Повторить
            </button>
          </p>
        ) : (
          config && (
            <>
              {config.chat ? (
                <>
                  <p className="font-medium text-slate-200" role="status">
                    {enabled
                      ? 'Бот отправляет опросы по расписанию.'
                      : 'Бот не отправляет новые опросы.'}
                  </p>
                  <p className="mt-1 text-xs">Чат {config.chat} · время по Москве</p>
                  <ul className="my-3 space-y-2">
                    {config.days.map((rule) => (
                      <li key={rule.day} className="rounded-lg bg-slate-950 px-3 py-2">
                        <div className="flex flex-wrap justify-between gap-1">
                          <strong className="text-slate-100">
                            {days[rule.day - 1]} · игра в {rule.start}
                          </strong>
                          <span className="text-green-400">
                            {rule.topic ? 'Тема ' + rule.topic : 'Общий чат'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs">
                          Опрос · {days[rule.publishDay - 1]} {rule.opens} → {days[rule.day - 1]}{' '}
                          {rule.closes}
                        </p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Подключите чат и выберите дни для опросов о сборах.</p>
              )}
              <Button
                className="mt-2 w-full"
                variant="secondary"
                disabled={save.isPending || settings.isFetching}
                onClick={() => {
                  setSaved(false);
                  save.reset();
                  setDraft(config);
                }}
              >
                {config.chat ? 'Настроить расписание' : 'Подключить Telegram'}
              </Button>
              {saved && (
                <p role="status" className="mt-2 text-green-400">
                  Настройки сохранены.
                </p>
              )}
              <p className="mt-2 text-xs">Уже опубликованные опросы, MVP и рекорды не изменятся.</p>
              {save.isError && (
                <p role="alert" className="mt-2 text-red-400">
                  Не удалось сохранить настройку. Попробуйте ещё раз.
                </p>
              )}
            </>
          )
        )}
      </div>
    </section>
  );
};
