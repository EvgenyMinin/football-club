import type { MonthlyAwardRow } from 'shared/api/database.types';

export const monthlyAwardLabels = {
  top_wins: 'Больше всего побед',
  top_scorer: 'Лучший бомбардир',
  top_assister: 'Лучший ассистент',
  top_g_plus_a: 'Лучший по системе «гол + пас»',
  top_utility: 'Самый полезный',
} satisfies Record<MonthlyAwardRow['award_type'], string>;
