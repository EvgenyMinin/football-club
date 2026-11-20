import { useState } from 'react';

import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';

import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { supabase } from 'shared/api/supabase';
import { Button, ConfirmModal, Input } from 'shared/ui';

const schema = z.object({
  password: z.string().min(6, 'Минимум 6 символов'),
});
type FormData = z.infer<typeof schema>;

export const UpdatePasswordPage = () => {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccessOpen, setIsSuccessOpen] = useState(false); // <-- Стейт для модалки успеха

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormData) => {
    setIsLoading(true);
    setError(null);

    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });

    setIsLoading(false);

    if (error) {
      setError(error.message);
    } else {
      setIsSuccessOpen(true); // <-- Открываем модалку вместо alert
    }
  };

  const handleSuccessClose = () => {
    setIsSuccessOpen(false);
    navigate('/groups'); // Переводим на главную после закрытия
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <h1 className="text-center text-xl font-bold text-slate-100">Новый пароль</h1>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Input type="password" placeholder="Введите новый пароль" {...register('password')} />
          {errors.password && <div className="text-xs text-red-400">{errors.password.message}</div>}

          <Button type="submit" isLoading={isLoading} className="w-full">
            Сохранить пароль
          </Button>
          {error && <div className="text-xs text-red-400">{error}</div>}
        </form>
      </div>

      {/* Модалка успешного обновления */}
      <ConfirmModal
        isOpen={isSuccessOpen}
        onClose={handleSuccessClose}
        onConfirm={handleSuccessClose}
        title="Пароль обновлен!"
        message="Ваш пароль был успешно изменен. Теперь вы можете войти с новым паролем."
        confirmText="Отлично"
        variant="primary"
        hideCancel={true} // <-- Скрываем кнопку отмены
      />
    </div>
  );
};
