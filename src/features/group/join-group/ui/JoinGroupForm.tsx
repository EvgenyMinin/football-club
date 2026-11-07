import { useEffect, useRef } from 'react';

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

  // Наш локальный реф для снятия фокуса
  const inputRef = useRef<HTMLInputElement>(null);

  // Достаем ref из register (это функция-коллбэк)
  const { ref: registerRef, ...restRegister } = register('code');

  // Объединяем наш реф и реф react-hook-form
  const setRefs = (element: HTMLInputElement | null) => {
    // Сохраняем в наш локальный реф
    inputRef.current = element;
    // Передаем в react-hook-form
    registerRef(element);
  };

  useEffect(() => {
    // Снимаем фокус при загрузке
    if (inputRef.current) {
      inputRef.current.blur();
    }
  }, []);

  const onSubmit = ({ code }: JoinGroupInput) => {
    joinGroup.mutate(code, { onSuccess: () => reset() });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
      <h3 className="text-lg font-semibold text-slate-100">Войти по коду</h3>
      <Input
        placeholder="Инвайт-код"
        autoComplete="off"
        autoCapitalize="characters"
        ref={setRefs} // <-- Передаем нашу функцию
        {...restRegister}
      />
      {errors.code && <div className="text-xs text-red-400">{errors.code.message}</div>}
      <Button type="submit" isLoading={joinGroup.isPending} className="w-full">
        Войти
      </Button>
      {joinGroup.error && <div className="text-xs text-red-400">{joinGroup.error.message}</div>}
      {joinGroup.isSuccess && <div className="text-xs text-green-400">Вы вступили в группу</div>}
    </form>
  );
};
