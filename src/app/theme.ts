type Theme = 'dark' | 'light';
const storageKey = 'football-club-theme';

export function readTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function initializeTheme() {
  document.documentElement.dataset.theme = readTheme();
}

export function saveTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // The selected theme still applies for the current session.
  }
}
