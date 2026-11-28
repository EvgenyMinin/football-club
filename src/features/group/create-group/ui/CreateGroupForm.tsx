import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { createGroupSchema, type CreateGroupInput } from '../model/schema';
import { useCreateGroup } from '../model/useCreateGroup';

export const CreateGroupForm = () => {
  const [isOpen, setIsOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateGroupInput>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: { name: '' },
  });

  const createGroup = useCreateGroup();

  const onSubmit = ({ name }: CreateGroupInput) => {
    createGroup.mutate(name, { onSuccess: () => reset() });
  };

  if (!isOpen) {
    return (
      <Button variant="secondary" className="w-full" onClick={() => setIsOpen(true)}>
        Создать группу
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6"
    >
      <h3 className="text-lg font-semibold text-slate-100">Создать группу</h3>
      <Input aria-label="Название группы" placeholder="Название группы" {...register('name')} />
      {errors.name && <div className="text-xs text-red-400">{errors.name.message}</div>}
      <div className="flex gap-2">
        <Button type="submit" isLoading={createGroup.isPending} className="flex-1">
          Создать
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          disabled={createGroup.isPending}
          onClick={() => {
            reset();
            createGroup.reset();
            setIsOpen(false);
          }}
        >
          {createGroup.isSuccess ? 'Закрыть' : 'Отмена'}
        </Button>
      </div>
      {createGroup.error && <div className="text-xs text-red-400">{createGroup.error.message}</div>}
      {createGroup.data && (
        <div className="rounded-lg bg-green-950 p-3 text-sm text-green-300">
          Группа «{createGroup.data.name}» создана. Код для приглашения:{' '}
          <b className="font-mono">{createGroup.data.invite_code}</b>
        </div>
      )}
    </form>
  );
};
