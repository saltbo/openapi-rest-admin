import { createContext, type ReactNode, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { LanguageProvider } from '~/shared/lib/language';
import { onPreferences, type Preferences, readPreferences, writePreferences } from '~/shared/persistence/preferences';
import { ApiNamesProvider } from '~/shared/ui/field-name';

export interface ShownPreferences {
  language: Preferences['language'];
  theme: 'light' | 'dark';
}

interface PreferencesValue {
  preferences: Preferences;
  change: (changed: Partial<Preferences>) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences);
  useEffect(() => onPreferences(setPreferences), []);
  const value = useMemo(
    () => ({
      preferences,
      change: (changed: Partial<Preferences>) => {
        const next = { ...preferences, ...changed };
        writePreferences(next);
      },
    }),
    [preferences],
  );
  return (
    <PreferencesContext value={value}>
      <LanguageProvider value={preferences.language}>
        <ApiNamesProvider value={preferences.showsApiNames === true}>{children}</ApiNamesProvider>
      </LanguageProvider>
    </PreferencesContext>
  );
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used within a PreferencesProvider');
  return value;
}

export function useShownTheme(): 'light' | 'dark' {
  const { theme } = usePreferences().preferences;
  const systemIsDark = useSyncExternalStore(subscribeToSystem, () => systemTheme().matches);
  if (theme === 'system') return systemIsDark ? 'dark' : 'light';
  return theme;
}

const shownTheme = ({ theme }: Preferences) => (theme === 'system' ? (systemTheme().matches ? 'dark' : 'light') : theme);

export function watchPreferences(listener: (shown: ShownPreferences) => void): () => void {
  let current = readPreferences();
  const tell = () => listener({ language: current.language, theme: shownTheme(current) });
  const stopChoices = onPreferences((chosen) => {
    current = chosen;
    tell();
  });
  const stopSystem = subscribeToSystem(tell);
  tell();
  return () => {
    stopChoices();
    stopSystem();
  };
}

const systemTheme = () => window.matchMedia('(prefers-color-scheme: dark)');

function subscribeToSystem(listener: () => void): () => void {
  const system = systemTheme();
  system.addEventListener('change', listener);
  return () => system.removeEventListener('change', listener);
}
