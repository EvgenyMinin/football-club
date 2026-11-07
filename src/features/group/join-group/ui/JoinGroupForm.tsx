import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { joinGroupSchema, type JoinGroupInput } from '../model/schema';
import { useJoinGroup } from '../model/useJoinGroup';

export const JoinGroupForm = () => {
  const [isOpen, setIsOpen] = useState(false);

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
    joinGroup.mutate(code, {
      onSuccess: () => {
        reset();
        setIsOpen(false); // Закрываем форму после успешного входа
      },
    });
  };

  if (!isOpen) {
    return (
      <Button variant="secondary" className="w-full" onClick={() => setIsOpen(true)}>
        Присоединиться к группе по коду
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <h3 className="text-lg font-semibold text-slate-100">Войти по коду</h3>
      <Input
        placeholder="Инвайт-код"
        autoComplete="off"
        autoCapitalize="characters"
        {...register('code')}
      />
      {errors.code && <div className="text-xs text-red-400">{errors.code.message}</div>}

      <div className="flex gap-2">
        <Button type="submit" isLoading={joinGroup.isPending} className="flex-1">
          Войти
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setIsOpen(false)}
          className="flex-1"
        >
          Отмена
        </Button>
      </div>

      {joinGroup.error && <div className="text-xs text-red-400">{joinGroup.error.message}</div>}
      {joinGroup.isSuccess && <div className="text-xs text-green-400">Вы вступили в группу</div>}
    </form>
  );
};
