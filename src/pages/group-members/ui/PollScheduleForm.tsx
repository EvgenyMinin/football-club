import { useState } from 'react';

import { useMutation } from '@tanstack/react-query';

import type { PollDay, PollSchedule } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';
import { Button, CopyButton, Input } from 'shared/ui';

const weekdays = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];
const field =
  'mt-1 h-11 min-w-0 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 text-base text-slate-100';

const newDay = (days: PollDay[]): PollDay => {
  const day = weekdays.findIndex((_, i) => !days.some((d) => d.day === i + 1)) + 1;
  return {
    day,
    publishDay: day === 1 ? 7 : day - 1,
    opens: '11:15',
    closes: '11:00',
    start: '21:15',
    topic: '',
    venue: days.at(-1)?.venue ?? '',
  };
};

const errors: Record<string, string> = {
  forbidden: 'Настроить опросы может только владелец группы.',
  chat_unverified:
    'Не удалось подтвердить чат. Проверьте ID, добавьте бота и временный код в описание группы.',
  chat_in_use: 'Этот чат уже подключён к другой группе.',
  not_forum: 'В этом чате нет тем. Очистите поля тем.',
  schedule_changed: 'Настройки уже изменились. Закройте форму и откройте её заново.',
  invalid_schedule: 'Проверьте чат, темы и время опросов.',
};

type Draft = Pick<PollSchedule, 'chat' | 'days' | 'revision'>;

async function saveSchedule(groupId: string, draft: Draft) {
  const { data, error } = await supabase.functions.invoke('publish-training-poll', {
    body: { action: 'save', groupId, ...draft },
  });
  if (error || data?.result !== 'saved') {
    const result =
      error?.context instanceof Response
        ? (await error.context.json().catch(() => null))?.result
        : null;
    throw new Error(
      errors[result] ?? 'Не удалось сохранить расписание. Проверьте подключение и повторите.',
    );
  }
}

function timeError(d: PollDay) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  if (d.closes >= d.start) return 'Закройте опрос до начала игры.';
  if (d.day === d.publishDay && minutes(d.closes) - minutes(d.opens) < 2)
    return 'Между публикацией и закрытием должно быть хотя бы две минуты.';
}

type Props = {
  groupId: string;
  initial: PollSchedule;
  onClose: (saved: boolean) => void;
};

export function PollScheduleForm({ groupId, initial, onClose }: Props) {
  const [chat, setChat] = useState(initial.chat);
  const [days, setDays] = useState(initial.days.length ? initial.days : [newDay([])]);
  const changedChat = chat !== initial.chat;
  const save = useMutation({
    mutationFn: () =>
      saveSchedule(groupId, {
        chat,
        revision: initial.revision,
        days: days.map((d) => ({ ...d, venue: d.venue.trim() })).sort((a, b) => a.day - b.day),
      }),
    onSuccess: () => onClose(true),
  });
  function update(i: number, patch: Partial<PollDay>) {
    setDays((prev) => prev.map((day, index) => (index === i ? { ...day, ...patch } : day)));
  }
  function changeChat(value: string) {
    const raw = value.trim();
    const id = raw.match(/^https:\/\/t\.me\/c\/(\d+)(?:\/|$)/)?.[1];
    const next = id ? '-100' + id : raw;
    if (next !== chat) setDays((prev) => prev.map((d) => ({ ...d, topic: '' })));
    setChat(next);
  }
  const invalid = days.some((d) => timeError(d) || !d.venue.trim() || Number(d.topic) > 2147483647);
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid && !save.isPending) save.mutate();
      }}
    >
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <label htmlFor="poll-chat" className="block text-sm font-medium text-slate-200">
          ID группы Telegram
          <Input
            id="poll-chat"
            className="mt-1"
            required
            pattern="-[1-9][0-9]{4,15}"
            placeholder="-100…"
            value={chat}
            onChange={(e) => changeChat(e.target.value)}
          />
        </label>
        <p className="text-xs text-slate-400">
          Можно вставить ссылку вида https://t.me/c/… из закрытой группы. При смене чата укажите
          темы заново.
        </p>
        {changedChat && (
          <div className="space-y-2 rounded-lg bg-slate-800 p-3 text-sm text-slate-200">
            <p>
              Добавьте @records_achievements_bot в группу с правами на отправку опросов и
              закрепление. Временно вставьте этот код в описание группы Telegram.
            </p>
            <code className="block text-xs break-all">{initial.code}</code>
            <CopyButton text={initial.code} />
            <p>После сохранения уберите код из описания. Проверка не отправляет сообщений.</p>
          </div>
        )}
        <h3 className="font-semibold text-slate-100">Расписание · МСК</h3>
        {days.map((d, i) => (
          <fieldset
            key={i}
            className="min-w-0 rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-slate-300"
          >
            <legend className="px-1 font-semibold text-slate-100">{weekdays[d.day - 1]}</legend>
            <div className="grid grid-cols-2 gap-3">
              {(['day', 'publishDay'] as const).map((key) => (
                <div
                  key={key}
                  className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-end gap-3"
                >
                  <label className="min-w-0">
                    {key === 'day' ? 'День игры' : 'День опроса'}
                    <select
                      className={field}
                      value={d[key]}
                      onChange={(e) => update(i, { [key]: Number(e.target.value) })}
                    >
                      {weekdays.map((name, n) => (
                        <option
                          key={name}
                          value={n + 1}
                          disabled={
                            key === 'day' && days.some((other, j) => i !== j && other.day === n + 1)
                          }
                        >
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="min-w-0">
                    {key === 'day' ? 'Начало' : 'Публикация'}
                    <input
                      className={field}
                      type="time"
                      required
                      value={key === 'day' ? d.start : d.opens}
                      onChange={(e) =>
                        update(
                          i,
                          key === 'day' ? { start: e.target.value } : { opens: e.target.value },
                        )
                      }
                    />
                  </label>
                </div>
              ))}
              <label>
                Закрытие
                <input
                  className={field}
                  type="time"
                  required
                  value={d.closes}
                  onChange={(e) => update(i, { closes: e.target.value })}
                />
              </label>
              <label htmlFor={`poll-topic-${i}`}>
                ID темы
                <Input
                  id={`poll-topic-${i}`}
                  className="mt-1 h-11"
                  inputMode="numeric"
                  pattern="([1-9][0-9]{0,9})?"
                  placeholder="Общая"
                  value={d.topic}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const link = raw.match(/^https:\/\/t\.me\/c\/(\d+)\/(\d+)(?:[/?]|$)/);
                    update(i, { topic: link && '-100' + link[1] === chat ? link[2] : raw });
                  }}
                />
              </label>
              <label htmlFor={`poll-venue-${i}`} className="col-span-2">
                Место в тексте опроса
                <Input
                  id={`poll-venue-${i}`}
                  className="mt-1"
                  required
                  maxLength={120}
                  value={d.venue}
                  placeholder="в Новом Оккервиле"
                  onChange={(e) => update(i, { venue: e.target.value })}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Опрос закроется в день игры. В ID темы можно вставить ссылку на тему этого чата.
              Оставьте поле пустым для общего чата.
            </p>
            {timeError(d) && (
              <p role="alert" className="mt-2 text-red-400">
                {timeError(d)}
              </p>
            )}
            {Number(d.topic) > 2147483647 && (
              <p role="alert" className="mt-2 text-red-400">
                Проверьте номер темы.
              </p>
            )}
            {days.length > 1 && (
              <button
                type="button"
                className="mt-2 min-h-10 text-red-400"
                onClick={() => setDays(days.filter((_, j) => i !== j))}
              >
                Удалить день
              </button>
            )}
          </fieldset>
        ))}
        {days.length < 7 && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setDays([...days, newDay(days)])}
          >
            + Добавить день
          </Button>
        )}
        <p className="text-sm text-slate-300">
          {initial.enabled
            ? 'Изменения применятся к следующим опросам.'
            : 'После сохранения опросы останутся выключены. Включите их переключателем.'}
        </p>
        {save.isError && (
          <p role="alert" className="text-sm text-red-400">
            {save.error.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="flex-1" disabled={invalid} isLoading={save.isPending}>
            Сохранить
          </Button>
          <Button variant="secondary" onClick={() => onClose(false)}>
            Отмена
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
