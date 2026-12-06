/**
 * Light and dark. The page follows the system until the visitor picks one;
 * the pick is remembered. The inline script in every page (core/pages.ts) sets
 * the theme before the first paint; this module keeps it right afterwards.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { THEME_KEY } from '../core/pages.ts';

export type ThemeChoice = 'system' | 'light' | 'dark';

const listeners = new Set<() => void>();

/**
 * The choice the browser kept. A browser may refuse a page its storage, and it refuses where the
 * storage is named, before any call of it (`typeof localStorage` throws there as well): so nothing
 * names the storage outside the `try`. This line runs as the script loads, before the first draw.
 */
function read(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system'; // no storage, or one that refuses: as the system has it
  }
}

let choice: ThemeChoice = read();

function systemTheme(): 'light' | 'dark' {
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(colors: { readonly light: string; readonly dark: string }, picked: ThemeChoice) {
  const theme = picked === 'system' ? systemTheme() : picked;
  document.documentElement.dataset.theme = theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', colors[theme]);
}

export function useTheme(colors: { readonly light: string; readonly dark: string }) {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => choice,
  );

  useEffect(() => {
    apply(colors, current);
    const media = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply(colors, current);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [colors, current]);

  const set = (next: ThemeChoice) => {
    choice = next;
    try {
      if (next === 'system') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
    listeners.forEach((listener) => listener());
  };
  return [current, set] as const;
}
