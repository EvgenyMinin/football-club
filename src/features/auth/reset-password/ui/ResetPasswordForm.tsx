import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button, Input } from 'shared/ui';

import { useResetPassword } from '../model/useResetPassword';

const schema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
});
type FormData = z.infer<typeof schema>;

export const ResetPasswordForm = ({ onCancel }: { onCancel: () => void }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const resetPassword = useResetPassword();

  const onSubmit = (values: FormData) => {
    resetPassword.mutate(values.email);
  };

  return (
    <div className="space-y-4">
      {!resetPassword.isSuccess ? (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
          <p className="text-sm text-slate-400">
            Введите email, указанный при регистрации. Мы отправим ссылку для сброса пароля.
          </p>
          <Input placeholder="Email" autoComplete="email" {...register('email')} />
          {errors.email && <div className="text-xs text-red-400">{errors.email.message}</div>}

          <div className="flex gap-2">
            <Button type="submit" isLoading={resetPassword.isPending} className="flex-1">
              Отправить ссылку
            </Button>
            <Button type="button" variant="secondary" onClick={onCancel} className="flex-1">
              Отмена
            </Button>
          </div>
          {resetPassword.error && (
            <div className="text-xs text-red-400">{resetPassword.error.message}</div>
          )}
        </form>
      ) : (
        <div className="space-y-4 text-center">
          <div className="rounded-lg bg-green-950/50 p-4 text-sm text-green-400">
            Письмо отправлено! Проверьте почту и перейдите по ссылке.
          </div>
          <Button variant="secondary" onClick={onCancel} className="w-full">
            Вернуться ко входу
          </Button>
        </div>
      )}
    </div>
  );
};
