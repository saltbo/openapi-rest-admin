import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { en } from '~/shared/lib/language/en';
import { linkTo, readLink, TRIAL_HOME } from '../link';
import { checkTrial, readAdapter, readDocumentAddress, readServer, type Trial, TrialProblem } from '../trial';

const trial: Trial = {
  title: 'Shop 商店',
  document: { url: 'https://shop.example.com/openapi.json' },
  adapter: { version: 1, defaults: { postToRecord: 'update' } },
  server: 'https://shop.example.com/v1',
  isSimulated: false,
};

beforeAll(() => vi.stubGlobal('location', new URL('https://site.example/own/s/api')));
afterAll(() => vi.unstubAllGlobals());

const reasonOf = (action: () => unknown): string => {
  try {
    action();
  } catch (error) {
    if (error instanceof TrialProblem) return error.explain(en.problems);
    throw error;
  }
  return 'taken';
};

const packed = async (content: unknown) => (await linkTo(content as Trial, (content as { page?: string }).page ?? '')).split('#')[1];

describe('addresses and adapters [spec: trial/credentials-stay-out-of-links]', () => {
  it.each([
    'https://shop.example.com/openapi.json?token=a1',
    'https://shop.example.com/openapi.json?X-Amz-Signature=a1',
    'https://shop.example.com/openapi.json?api_key=a1',
    'https://shop.example.com/openapi.json#access_token=a1',
  ])('%s holds a credential', (address) => {
    expect(reasonOf(() => readDocumentAddress(address))).toMatch(/looks like a credential/);
  });

  it('a password in an address is refused', () => {
    expect(reasonOf(() => readDocumentAddress('https://ada:pw@shop.example.com/a.json'))).toBe(en.problems.addressHasPassword);
    expect(reasonOf(() => readServer('https://ada:pw@shop.example.com'))).toBe(en.problems.addressHasPassword);
  });

  it('a value for a key in an adapter is refused, wherever it is', () => {
    const adapter = { version: 1, resources: { '/a': { operations: { list: { query: { api_key: 'a1' } } } } } };

    expect(reasonOf(() => readAdapter(JSON.stringify(adapter)))).toContain('"api_key"');
    expect(reasonOf(() => checkTrial({ v: 1, ...trial, adapter }))).toContain('"api_key"');
  });

  it('other addresses and adapters are taken', () => {
    expect(readDocumentAddress(' https://shop.example.com/a.json?version=2#top ')).toBe('https://shop.example.com/a.json?version=2');
    expect(readServer('https://shop.example.com/v1/')).toBe('https://shop.example.com/v1');
    expect(readAdapter('  ')).toBeUndefined();
  });
});

describe('links [spec: trial/links-are-not-trusted]', () => {
  it('bring back what was shared, at the same place', async () => {
    const link = await linkTo(trial, '/r/orders?page=2');

    expect(link).toMatch(/^https:\/\/site\.example\/try#[\w-]+$/);
    expect(await readLink(new URL(link).hash)).toEqual({ trial, page: `${TRIAL_HOME}/r/orders?page=2` });
  });

  it.each(['//evil.example/x', '/../../../live', '/%2e%2e/%2e%2e/%2e%2e/try', 'https://evil.example', '/\\evil.example'])('%s stays inside the admin', async (page) => {
    const { page: opened } = await readLink(await packed({ ...trial, page }));

    expect(new URL(opened, 'https://site.example').href).toMatch(/^https:\/\/site\.example\/own\/s\/api(\/|$)/);
  });

  it.each([
    ['another kind of address', { ...trial, server: 'javascript:alert(1)' }],
    ['a server on this site', { ...trial, server: '/api' }],
    ['a document on this device', { ...trial, document: { url: 'file:///etc/passwd' } }],
    ['real records from nowhere', { ...trial, server: undefined }],
    ['no document', { ...trial, document: {} }],
    ['an unclear kind of data', { ...trial, isSimulated: 'no' }],
    ['a query that would swallow the path', { ...trial, server: 'https://evil.example/?' }],
  ])('%s is refused', async (_, content) => {
    const link = await packed(content);

    await expect(readLink(link)).rejects.toBeInstanceOf(TrialProblem);
  });

  it('a link that was cut off is refused', async () => {
    const link = await packed(trial);

    await expect(readLink(link.slice(0, -12))).rejects.toBeInstanceOf(TrialProblem);
    await expect(readLink('#%%%')).rejects.toBeInstanceOf(TrialProblem);
  });

  it('a file too large for a link is refused', async () => {
    const text = Array.from({ length: 20_000 }, (_, index) => Math.sin(index)).join();

    await expect(linkTo({ ...trial, document: { text } }, '')).rejects.toBeInstanceOf(TrialProblem);
  });
});
