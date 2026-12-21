export type CastleTheme = 'light-original' | 'dark-gothic';

/**
 * ONE-LINE MANUAL THEME SWITCH:
 * Change this single constant between 'light-original' and 'dark-gothic'
 * to change the default theme across the entire Castle safely.
 */
export const DEFAULT_THEME: CastleTheme = 'light-original';

const STORAGE_KEY = 'velumiratio-castle-theme-v1';

const THEME_META_COLORS: Record<CastleTheme, string> = {
  'light-original': '#0A0A0A',
  'dark-gothic': '#050505',
};

export function getStoredTheme(): CastleTheme {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light-original' || saved === 'dark-gothic') {
      return saved;
    }
  } catch {
    // Ignore storage errors (private browsing / restricted iframes)
  }
  return DEFAULT_THEME;
}

export function applyCastleTheme(theme: CastleTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META_COLORS[theme]);
  }
}

export function setCastleTheme(theme: CastleTheme): void {
  applyCastleTheme(theme);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Safe no-op if storage unavailable
  }
}

export function applyInitialTheme(): CastleTheme {
  const theme = getStoredTheme();
  applyCastleTheme(theme);
  return theme;
}
