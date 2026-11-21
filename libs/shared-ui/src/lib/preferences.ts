export type ThemePreference = 'system' | 'light' | 'dark';
export type TextSizePreference = 'normal' | 'large';

const THEME_KEY = 'growthplug_care_theme';
const TEXT_KEY = 'growthplug_care_text';

/** Storage can be blocked (private windows); every access is guarded. */
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* the preference just won't persist */
  }
}

export function applyStoredPreferences(): void {
  const theme = read(THEME_KEY);
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset['theme'] = theme;
  if (read(TEXT_KEY) === 'large') document.documentElement.dataset['text'] = 'large';
}

export function cycleTheme(): ThemePreference {
  const current = document.documentElement.dataset['theme'];
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const next: ThemePreference = (current ?? (prefersDark ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset['theme'] = next;
  write(THEME_KEY, next);
  return next;
}

export function toggleLargeText(): TextSizePreference {
  const large = document.documentElement.dataset['text'] === 'large';
  if (large) delete document.documentElement.dataset['text'];
  else document.documentElement.dataset['text'] = 'large';
  write(TEXT_KEY, large ? 'normal' : 'large');
  return large ? 'normal' : 'large';
}
