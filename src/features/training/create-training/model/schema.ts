import { z } from 'zod';

export const createTrainingSchema = z.object({
  title: z.string().min(2, 'Минимум 2 символа'),
  date: z.string().min(1, 'Выберите дату'),
  max_players: z.number().min(2, 'Минимум 2 игрока').max(50, 'Максимум 50 игроков'),
  team_count: z.number().min(2).max(4),
  team_a_name: z.string().min(1, 'Введите название'),
  team_b_name: z.string().min(1, 'Введите название'),
  team_c_name: z.string().optional(),
  team_d_name: z.string().optional(),
});

export type CreateTrainingInput = z.infer<typeof createTrainingSchema>;
