export const matchTimerKey = (matchId: string) => `match-timer:${matchId}`;

export const clearMatchTimer = (matchId: string) => {
  try {
    localStorage.removeItem(matchTimerKey(matchId));
  } catch {
    // The browser may block access to local storage.
  }
};
