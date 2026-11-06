import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { getTodayISO } from 'shared/lib';
import { Button, Input } from 'shared/ui';

import { createTrainingSchema, type CreateTrainingInput } from '../model/schema';
import { useCreateTraining } from '../model/useCreateTraining';

export const CreateTrainingForm = ({ groupId }: { groupId: string }) => {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<CreateTrainingInput>({
    resolver: zodResolver(createTrainingSchema),
    defaultValues: {
      title: '',
      date: getTodayISO(),
      max_players: 14,
    },
  });

  const createTraining = useCreateTraining(groupId);

  const onSubmit = (values: CreateTrainingInput) => {
    createTraining.mutate(values, {
      onSuccess: () => reset({ ...values, title: '' }),
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <h3 className="text-lg font-semibold text-slate-100">Создать тренировку</h3>

      <Input placeholder="Название (напр. Вторник, 20:00)" {...register('title')} />
      {errors.title && <div className="text-xs text-red-400">{errors.title.message}</div>}

      <div>
        <label htmlFor="training-date" className="mb-1 block text-xs text-slate-400">
          Дата тренировки
        </label>
        <Input id="training-date" type="date" min={getTodayISO()} {...register('date')} />
        {errors.date && <div className="text-xs text-red-400">{errors.date.message}</div>}
      </div>

      <div>
        <label htmlFor="training-max-players" className="mb-1 block text-xs text-slate-400">
          Лимит игроков
        </label>
        <Controller
          control={control}
          name="max_players"
          render={({ field }) => (
            <div className="grid grid-cols-[48px_1fr_48px] items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => field.onChange(Math.max(2, field.value - 1))}
                className="h-12 w-12 shrink-0 !p-0 text-2xl"
                aria-label="Уменьшить лимит игроков"
              >
                −
              </Button>

              <Input
                id="training-max-players"
                type="text"
                readOnly
                value={field.value}
                // Делаем инпут прозрачным и убираем рамку, чтобы цифра парила в воздухе
                className="h-12 w-full border-none bg-transparent text-center text-2xl font-semibold shadow-none focus:ring-0"
              />

              <Button
                type="button"
                variant="secondary"
                onClick={() => field.onChange(Math.min(50, field.value + 1))}
                className="h-12 w-12 shrink-0 !p-0 text-2xl"
                aria-label="Увеличить лимит игроков"
              >
                +
              </Button>
            </div>
          )}
        />
        {errors.max_players && (
          <div className="text-xs text-red-400">{errors.max_players.message}</div>
        )}
      </div>

      <Button type="submit" isLoading={createTraining.isPending} className="!mt-6 w-full">
        Создать
      </Button>
      {createTraining.error && (
        <div className="text-xs text-red-400">{createTraining.error.message}</div>
      )}
    </form>
  );
};
