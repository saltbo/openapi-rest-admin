import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseLanguage } from '~/shared/lib/language';
import { readPreferences, writePreferences } from '../preferences';

const KEY = 'openapi-rest-admin:preferences';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the language of the admin [spec: interface/language-of-the-reader]', () => {
  it.each([
    [['zh-TW', 'en'], 'zh-CN'],
    [['fr', 'en-GB', 'zh'], 'en'],
    [['fr', 'zh-Hans-CN'], 'zh-CN'],
    [['fr', 'de'], 'en'],
    [[], 'en'],
  ])('for a browser that prefers %j is %s', (preferred, language) => {
    expect(chooseLanguage(preferred)).toBe(language);
  });
});

describe('a chosen language and theme [spec: interface/choice-is-remembered]', () => {
  it('win over those of the browser', () => {
    writePreferences({ language: 'zh-CN', theme: 'dark' });
    expect(readPreferences()).toEqual({ language: 'zh-CN', theme: 'dark' });
  });

  it.each(['{', 'null', '{"v":2,"language":"en","theme":"dark"}', '{"v":1,"language":"fr","theme":"dark"}'])('that cannot be read is reported and left in place: %s', (stored) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    localStorage.setItem(KEY, stored);
    expect(readPreferences()).toEqual({ language: 'en', theme: 'system' });
    expect(warn).toHaveBeenCalledOnce();
    expect(localStorage.getItem(KEY)).toBe(stored);
  });
});
