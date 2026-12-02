export const calcMatchUtility = (
  goalDifference: number,
  goals: number,
  assists: number,
  ownGoals: number | null,
) => Math.sign(goalDifference) + goals + assists - (ownGoals ?? 0);
