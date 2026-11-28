import { useController, useForm } from 'react-hook-form';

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
      team_count: 3,
      team_a_name: 'Зеленые',
      team_b_name: 'Салатовые',
      team_c_name: 'Оранжевые',
    },
  });

  const createTraining = useCreateTraining(groupId);
  const { field: teamCountField } = useController({ control, name: 'team_count' });
  const teamCount = teamCountField.value;

  const onSubmit = (values: CreateTrainingInput) => {
    createTraining.mutate(values, {
      onSuccess: () => reset({ ...values, title: '', date: getTodayISO() }),
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <h3 className="text-lg font-semibold text-slate-100">Создать сбор</h3>

      <Input placeholder="Название (напр. Вторник, 20:00)" {...register('title')} />
      {errors.title && <div className="text-xs text-red-400">{errors.title.message}</div>}

      <div>
        <label htmlFor="training-date" className="mb-1 block text-xs text-slate-400">
          Дата сбора
        </label>
        <Input id="training-date" type="date" min={getTodayISO()} {...register('date')} />
        {errors.date && <div className="text-xs text-red-400">{errors.date.message}</div>}
      </div>

      <fieldset>
        <legend className="mb-1 text-xs text-slate-400">Количество команд</legend>
        <div className="grid grid-cols-3 gap-2">
          {[2, 3, 4].map((count) => (
            <label key={count} className="relative">
              <input
                type="radio"
                name={teamCountField.name}
                value={count}
                checked={teamCount === count}
                onChange={() => teamCountField.onChange(count)}
                onBlur={teamCountField.onBlur}
                ref={count === 2 ? teamCountField.ref : undefined}
                className="peer sr-only"
              />
              <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200 peer-checked:border-green-500 peer-checked:bg-green-900/30 peer-checked:text-green-300 peer-focus-visible:outline-2 peer-focus-visible:outline-green-500">
                {count}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Динамические поля для названий команд */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Input placeholder="Название команды A" {...register('team_a_name')} />
        </div>
        <div>
          <Input placeholder="Название команды B" {...register('team_b_name')} />
        </div>
        {teamCount >= 3 && (
          <div>
            <Input placeholder="Название команды C" {...register('team_c_name')} />
          </div>
        )}
        {teamCount === 4 && (
          <div>
            <Input placeholder="Название команды D" {...register('team_d_name')} />
          </div>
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
