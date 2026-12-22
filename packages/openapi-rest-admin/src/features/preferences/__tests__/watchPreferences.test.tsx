import { cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PreferencesProvider, usePreferences, watchPreferences } from '../PreferencesProvider';

const KEY = 'openapi-rest-admin:preferences';

let systemIsDark = false;
let tellSystem: (() => void)[] = [];

beforeEach(() => {
  systemIsDark = false;
  tellSystem = [];
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return systemIsDark;
    },
    addEventListener: (_: string, listener: () => void) => tellSystem.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      tellSystem = tellSystem.filter((other) => other !== listener);
    },
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Chooser({ name }: { name: string }) {
  const { preferences, change } = usePreferences();
  return (
    <section aria-label={name}>
      <output>{`${preferences.language} ${preferences.theme}`}</output>
      <button onClick={() => change({ language: 'zh-CN' })}>Chinese</button>
      <button onClick={() => change({ theme: 'dark' })}>Dark</button>
    </section>
  );
}

it('a page is told the language and the theme now, and when either changes [spec: interface/page-can-follow]', async () => {
  const user = userEvent.setup();
  const told = vi.fn();
  const view = render(
    <PreferencesProvider>
      <Chooser name="admin" />
    </PreferencesProvider>,
  );
  const stop = watchPreferences(told);

  expect(told.mock.calls).toEqual([[{ language: 'en', theme: 'light' }]]);
  await user.click(within(view.container).getByText('Chinese'));
  await user.click(within(view.container).getByText('Dark'));
  expect(told.mock.calls.slice(1)).toEqual([[{ language: 'zh-CN', theme: 'light' }], [{ language: 'zh-CN', theme: 'dark' }]]);

  stop();
  await user.click(within(view.container).getByText('Dark'));
  expect(told).toHaveBeenCalledTimes(3);
});

it('a page is told of a change in another admin of the page [spec: interface/page-can-follow]', async () => {
  const user = userEvent.setup();
  const told = vi.fn();
  const first = render(
    <PreferencesProvider>
      <Chooser name="first" />
    </PreferencesProvider>,
  );
  const second = render(
    <PreferencesProvider>
      <Chooser name="second" />
    </PreferencesProvider>,
  );
  watchPreferences(told);

  await user.click(within(second.container).getByText('Chinese'));

  expect(told).toHaveBeenLastCalledWith({ language: 'zh-CN', theme: 'light' });
  expect(within(first.container).getByRole('status').textContent).toBe('zh-CN system');
});

it('a page is told when the system changes its theme [spec: interface/page-can-follow]', () => {
  const told = vi.fn();
  watchPreferences(told);

  systemIsDark = true;
  for (const tell of tellSystem) tell();
  expect(told).toHaveBeenLastCalledWith({ language: 'en', theme: 'dark' });
  expect(told).toHaveBeenCalledTimes(2);
});

it('a page is told the choice that was stored [spec: interface/page-can-follow]', () => {
  localStorage.setItem(KEY, JSON.stringify({ v: 1, language: 'zh-CN', theme: 'dark' }));
  const told = vi.fn();
  watchPreferences(told);

  expect(told.mock.calls).toEqual([[{ language: 'zh-CN', theme: 'dark' }]]);
  systemIsDark = true;
  for (const tell of tellSystem) tell();
  expect(told).toHaveBeenLastCalledWith({ language: 'zh-CN', theme: 'dark' });
});
