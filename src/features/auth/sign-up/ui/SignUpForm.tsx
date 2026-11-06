import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Input } from 'shared/ui';

import { signUpSchema, type SignUpInput } from '../model/schema';
import { useSignUp } from '../model/useSignUp';

export const SignUpForm = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const signUp = useSignUp();
  const onSubmit = (values: SignUpInput) => signUp.mutate(values);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
      <Input placeholder="Имя" autoComplete="name" {...register('name')} />
      {errors.name && <div className="text-xs text-red-400">{errors.name.message}</div>}

      <Input placeholder="Email" autoComplete="email" {...register('email')} />
      {errors.email && <div className="text-xs text-red-400">{errors.email.message}</div>}

      <Input
        type="password"
        placeholder="Пароль"
        autoComplete="new-password"
        {...register('password')}
      />
      {errors.password && <div className="text-xs text-red-400">{errors.password.message}</div>}

      <Button type="submit" disabled={isSubmitting || signUp.isPending} className="w-full">
        {signUp.isPending ? 'Регистрация…' : 'Зарегистрироваться'}
      </Button>

      {signUp.error && <div className="text-xs text-red-400">{signUp.error.message}</div>}
      {signUp.isSuccess && (
        <div className="text-xs text-green-400">Готово. Проверьте email, затем войдите.</div>
      )}
    </form>
  );
};
