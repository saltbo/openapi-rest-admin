import { watchPreferences } from 'openapi-rest-admin';
import { useSyncExternalStore } from 'react';
import { type Dictionary, en } from './en';
import { zhCN } from './zh-CN';

export type { Dictionary };
export const DICTIONARIES = { en, 'zh-CN': zhCN };
export type Language = keyof typeof DICTIONARIES;

let language: Language = 'en';
const listeners = new Set<() => void>();

export function followPreferences(): void {
  watchPreferences((shown) => {
    language = shown.language;
    document.documentElement.lang = shown.language;
    document.documentElement.dataset.theme = shown.theme;
    for (const listener of listeners) listener();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useText = (): Dictionary => DICTIONARIES[useSyncExternalStore(subscribe, () => language)];
