import type { MonthlyAwardRow } from 'shared/api/database.types';

export const monthlyAwardLabels = {
  top_wins: 'Лидер по победам',
  top_scorer: 'Лучший бомбардир',
  top_assister: 'Лучший ассистент',
  top_g_plus_a: 'Лидер по системе «гол + пас»',
  top_utility: 'Лидер по полезности',
} satisfies Record<MonthlyAwardRow['award_type'], string>;
