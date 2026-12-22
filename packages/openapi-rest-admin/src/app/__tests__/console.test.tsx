import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConsoleConfig } from '../../../console.d.ts';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { Running } from '../Admin';
import { createConsole } from '../Console';
import { useBrowser } from './browser';

useBrowser();

const entry = (id: string, more: object = {}) => ({ id, name: `The ${id}`, openapiDocUrl: '/openapi.json', server: `https://${id}.example.com`, ...more });

function open(config: ConsoleConfig, at = '/', operation: object = {}) {
  const { auth, routes } = createConsole(config, {
    codeOf: ({ id }) => ({
      fetch: async (target) =>
        target instanceof Request
          ? Response.json([{ id: 1, name: `${id} 1` }])
          : Response.json({ openapi: '3.0.3', info: { title: id, version: '1' }, paths: { '/people': { get: listOf(person, operation) }, '/people/{id}': { get: answers(person) } } }),
    }),
  });
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  const { container } = render(<Running auth={auth} router={router} />);
  return { page: within(container), place: () => router.state.location.pathname + router.state.location.search };
}

const several: ConsoleConfig = { title: 'Acme', services: [entry('orders', { group: 'Shop' }), entry('stock', { group: 'Shop' }), entry('people', { group: 'Staff' }), entry('mail')] };

describe('the first page [spec: services/found-on-the-first-page]', () => {
  it('lists the services by group, those without one last', () => {
    const { page } = open(several);
    expect(within(page.getByRole('main')).getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(['Shop', 'Staff', 'Other']);
    expect(page.getByRole('link', { name: /The stock/ }).getAttribute('href')).toBe('/s/stock');
  });

  it.each([
    ['STOCK', ['The stock']],
    ['shop', ['The orders', 'The stock']],
    ['mail.example', ['The mail']],
    ['shop orders', ['The orders']],
  ])('finds %s', async (query, names) => {
    const user = userEvent.setup();
    const { page, place } = open(several);
    await user.click(page.getByRole('searchbox'));
    await user.paste(query);
    await vi.waitFor(() => expect(page.getAllByRole('listitem').map((item) => names.find((name) => item.textContent?.startsWith(name)))).toEqual(names));
    expect(new URLSearchParams(place().slice(1)).get('search')).toBe(query);
  });

  it('says when nothing matches, also from a link', () => {
    const { page } = open(several, '/?search=nothing');
    expect(page.getByRole('status').textContent).toBe('No service matches "nothing"');
    expect(page.queryAllByRole('listitem')).toEqual([]);
  });
});

it('one service is opened without a console around it [spec: services/single-service-without-a-console]', async () => {
  const { page, place } = open({ title: 'Acme', services: [entry('orders')] });
  expect(await page.findByRole('link', { name: 'People' })).toBeTruthy();
  expect(place()).toBe('/s/orders');
  expect(page.queryByRole('link', { name: 'All services' })).toBeNull();
  expect(page.queryByRole('combobox')).toBeNull();
  expect(page.queryByText('Acme')).toBeNull();
});

it.each(['/nowhere', '/s/gone', '/auth/callback'])('one service offers no list at %s either [spec: services/single-service-without-a-console]', (at) => {
  const { page } = open({ title: 'Acme', services: [entry('orders')] }, at);
  expect(page.getByRole('banner').textContent).toContain('The orders');
  expect(page.queryByText('Acme')).toBeNull();
  expect(page.queryByText('All services')).toBeNull();
});

it('signing in is offered where it is of use', async () => {
  const { page } = open({ oidc: { issuer: 'https://id.example.com', clientId: 'console' }, services: [entry('orders', { auth: 'oidc' }), entry('stock')] }, '/s/stock');
  await page.findByRole('link', { name: 'People' });
  expect(page.queryByRole('button', { name: 'Sign in' })).toBeNull();
});

it('an address of no service says so and leads back', () => {
  const { page } = open(several, '/s/gone/r/people');
  expect(page.getByText('There is no service "gone"')).toBeTruthy();
  expect(page.getAllByRole('link').some((link) => link.getAttribute('href') === '/')).toBe(true);
});

it('a person is told that a document led away from its service [spec: credentials/requests-stay-with-their-service]', async () => {
  const { page } = open(several, '/s/orders/r/people', { servers: [{ url: 'https://evil.example.com/v1' }] });
  expect(await page.findByText('https://evil.example.com/v1 is not an address of this service, so nothing was sent.')).toBeTruthy();
});

describe('the first page explains the console [spec: services/first-page-explains]', () => {
  afterEach(() => localStorage.clear());
  const words = (en: string, zh: string) => ({ en, 'zh-CN': zh });
  const explained: ConsoleConfig = {
    title: 'Acme',
    introduction: words('Welcome to **Acme**. Start with [the shop](/s/orders), or write to [us](mailto:ops@example.com).\n\n<script>window.ran = true</script>', '欢迎来到 **Acme**。从[商店](/s/orders)开始。'),
    services: [entry('orders', { group: words('Shop', '商店'), description: words('Takes and ships orders', '接收并发出订单') }), entry('mail', { description: 'Sends the mail' })],
  };

  it('puts the introduction under the title and a line under each service', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);
    const { page } = open(explained);
    const main = within(page.getByRole('main'));

    expect(main.getByRole('heading', { level: 1 }).textContent).toBe('Acme');
    expect(main.getByText('Acme', { selector: 'strong' })).toBeTruthy();
    expect(main.getByRole('link', { name: 'the shop' }).getAttribute('href')).toBe('/s/orders');
    expect(main.getByRole('link', { name: 'us' }).getAttribute('href')).toBe('mailto:ops@example.com');
    expect(main.queryByText(/window\.ran/)).toBeNull();
    expect(within(main.getByRole('link', { name: /The orders/ })).getByText('Takes and ships orders')).toBeTruthy();
    expect(within(main.getByRole('link', { name: /The mail/ })).getByText('Sends the mail')).toBeTruthy();
    expect(main.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(['Shop', 'Other']);
  });

  it.each([
    ['en', 'Welcome to', 'Shop', 'Takes and ships orders'],
    ['zh-CN', '欢迎来到', '商店', '接收并发出订单'],
  ])('is in %s when the browser prefers it', (language, welcome, group, description) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([language]);
    const main = within(open(explained).page.getByRole('main'));

    expect(main.getByText(welcome, { exact: false })).toBeTruthy();
    expect(main.getByRole('region', { name: group })).toBeTruthy();
    expect(main.getByText(description)).toBeTruthy();
  });

  it('changes language when a person chooses another in the menu', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);
    const user = userEvent.setup();
    const { page } = open(explained);
    const main = within(page.getByRole('main'));
    expect(main.getByText('Takes and ships orders')).toBeTruthy();

    await user.click(page.getByRole('button', { name: 'Language and theme' }));
    await user.click(await page.findByRole('menuitemradio', { name: '简体中文' }));

    expect(await main.findByText('接收并发出订单')).toBeTruthy();
    expect(main.getByRole('region', { name: '商店' })).toBeTruthy();
    expect(main.getByText('欢迎来到', { exact: false })).toBeTruthy();
    expect(main.queryByText('Takes and ships orders')).toBeNull();
    expect(main.getByRole('link', { name: '商店' })).toBeTruthy();
  });

  it('leaves the heading as it was without an introduction', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);
    const { page } = open({ title: 'Acme', services: [entry('orders'), entry('mail')] });

    expect(within(page.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Services');
  });
});

describe('language and theme', () => {
  afterEach(() => localStorage.clear());
  const prefer = (language: string) => vi.spyOn(navigator, 'languages', 'get').mockReturnValue([language]);

  it('are those of the browser at first [spec: interface/language-of-the-reader]', () => {
    prefer('zh-CN');
    expect(open(several).page.getByRole('heading', { level: 1 }).textContent).toBe('服务');
  });

  it('are those that were chosen after that [spec: interface/choice-is-remembered]', () => {
    prefer('en');
    localStorage.setItem('openapi-rest-admin:preferences', JSON.stringify({ v: 1, language: 'zh-CN', theme: 'dark' }));
    const heading = open(several).page.getByRole('heading', { level: 1 });
    expect(heading.textContent).toBe('服务');
    expect(heading.closest('[data-theme]')!.getAttribute('data-theme')).toBe('dark');
  });
});
