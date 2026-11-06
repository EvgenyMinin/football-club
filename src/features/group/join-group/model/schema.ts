import { z } from 'zod';

export const joinGroupSchema = z.object({
  code: z.string().trim().min(4, 'Слишком короткий код'),
});

export type JoinGroupInput = z.infer<typeof joinGroupSchema>;
