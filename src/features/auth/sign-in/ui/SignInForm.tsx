import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { signInSchema, type SignInInput } from '../model/schema';
import { useSignIn } from '../model/useSignIn';

export const SignInForm = ({ onSuccess }: { onSuccess?: () => void }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const signIn = useSignIn();

  const onSubmit = (values: SignInInput) => {
    signIn.mutate(values, { onSuccess: () => onSuccess?.() });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
      <Input placeholder="Email" autoComplete="email" {...register('email')} />
      {errors.email && <div className="text-xs text-red-400">{errors.email.message}</div>}

      <Input
        type="password"
        placeholder="Пароль"
        autoComplete="current-password"
        {...register('password')}
      />
      {errors.password && <div className="text-xs text-red-400">{errors.password.message}</div>}

      <Button type="submit" disabled={isSubmitting || signIn.isPending} className="w-full">
        {signIn.isPending ? 'Вход…' : 'Войти'}
      </Button>

      {signIn.error && <div className="text-xs text-red-400">{signIn.error.message}</div>}
    </form>
  );
};
