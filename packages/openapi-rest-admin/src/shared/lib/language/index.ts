import { createContext, useContext } from 'react';
import { type Dictionary, en } from './en';
import { zhCN } from './zh-CN';

export type { Dictionary };

export const LANGUAGES = { en: 'English', 'zh-CN': '简体中文' } as const;
export type Language = keyof typeof LANGUAGES;
export type TextInLanguages = string | Record<Language, string>;

export const inLanguage = (text: TextInLanguages, language: Language): string => (typeof text === 'string' ? text : text[language]);

const DICTIONARIES: Record<Language, Dictionary> = { en, 'zh-CN': zhCN };

export function chooseLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    if (/^zh\b/i.test(tag)) return 'zh-CN';
    if (/^en\b/i.test(tag)) return 'en';
  }
  return 'en';
}

const LanguageContext = createContext<Language>('en');
export const LanguageProvider = LanguageContext.Provider;

export function useLanguage(): Language {
  return useContext(LanguageContext);
}

export function useText(): Dictionary {
  return DICTIONARIES[useLanguage()];
}
