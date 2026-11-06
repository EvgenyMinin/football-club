import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { joinGroupSchema, type JoinGroupInput } from '../model/schema';
import { useJoinGroup } from '../model/useJoinGroup';

export const JoinGroupForm = () => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JoinGroupInput>({
    resolver: zodResolver(joinGroupSchema),
    defaultValues: { code: '' },
  });

  const joinGroup = useJoinGroup();

  const onSubmit = ({ code }: JoinGroupInput) => {
    joinGroup.mutate(code, { onSuccess: () => reset() }); // code уже обрезан благодаря .trim() в Zod
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
      <h3 className="text-lg font-semibold text-slate-100">Войти по коду</h3>
      <Input
        placeholder="Инвайт-код"
        autoCapitalize="characters"
        {...register('code')}
      />
      {errors.code && <div className="text-xs text-red-400">{errors.code.message}</div>}
      <Button type="submit" disabled={joinGroup.isPending} className="w-full">
        {joinGroup.isPending ? 'Вход…' : 'Войти'}
      </Button>
      {joinGroup.error && <div className="text-xs text-red-400">{joinGroup.error.message}</div>}
      {joinGroup.isSuccess && <div className="text-xs text-green-400">Вы вступили в группу</div>}
    </form>
  );
};