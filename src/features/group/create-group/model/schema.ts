import { z } from 'zod';

export const createGroupSchema = z.object({
  name: z.string().min(2, 'Минимум 2 символа'),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
