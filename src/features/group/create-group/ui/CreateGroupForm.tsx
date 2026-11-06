import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { createGroupSchema, type CreateGroupInput } from '../model/schema';
import { useCreateGroup } from '../model/useCreateGroup';

export const CreateGroupForm = () => {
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

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
      <h3 className="text-lg font-semibold text-slate-100">Создать группу</h3>
      <Input
        placeholder="Название группы"
        {...register('name')}
      />
      {errors.name && <div className="text-xs text-red-400">{errors.name.message}</div>}
      <Button type="submit" disabled={createGroup.isPending} className="w-full">
        {createGroup.isPending ? 'Создание…' : 'Создать'}
      </Button>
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