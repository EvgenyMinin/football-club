import { z } from 'zod';

export const signInSchema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
  password: z.string().min(6, 'Минимум 6 символов'),
});

export type SignInInput = z.infer<typeof signInSchema>;
