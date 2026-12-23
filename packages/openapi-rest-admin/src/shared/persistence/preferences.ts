import { browserStorage } from './browserStorage';
import { chooseLanguage, type Language, LANGUAGES } from '~/shared/lib/language';

const KEY = 'openapi-rest-admin:preferences';
const VERSION = 1;
export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export interface Preferences {
  language: Language;
  theme: Theme;
  showsApiNames?: boolean;
}

export function readPreferences(): Preferences {
  const standard: Preferences = { language: chooseLanguage(navigator.languages), theme: 'system' };
  const stored = browserStorage('localStorage')?.getItem(KEY);
  if (stored == null) return standard;
  const preferences = decode(stored);
  if (preferences) return preferences;
  console.warn(`The stored preferences under "${KEY}" could not be read and are ignored.`);
  return standard;
}

export function writePreferences({ language, theme, showsApiNames }: Preferences): void {
  const written = { language, theme, ...(showsApiNames && { showsApiNames }) };
  browserStorage('localStorage')?.setItem(KEY, JSON.stringify({ v: VERSION, ...written }));
  for (const listener of listeners) listener(written);
}

const listeners = new Set<(preferences: Preferences) => void>();

export function onPreferences(listener: (preferences: Preferences) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function decode(stored: string): Preferences | null {
  let value: Partial<Preferences> & { v?: unknown };
  try {
    value = JSON.parse(stored);
  } catch {
    return null;
  }
  const { v, language, theme, showsApiNames } = value ?? {};
  if (v !== VERSION || !language || !(language in LANGUAGES) || !theme || !THEMES.includes(theme)) return null;
  return { language, theme, ...(showsApiNames === true && { showsApiNames }) };
}
