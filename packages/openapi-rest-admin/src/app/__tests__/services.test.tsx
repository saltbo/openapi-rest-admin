import { cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { type Application, createAdmin, Running } from '../Admin';
import { useBrowser } from './browser';

const paging = [
  { name: 'page', in: 'query', schema: { type: 'integer' } },
  { name: 'limit', in: 'query', schema: { type: 'integer' } },
];

function serve(name: string, count = 1, extra: Partial<Parameters<typeof createAdmin>[0]> = {}, parameters = paging, operation: object = {}) {
  const origin = `https://${name}.example.com`;
  const document = {
    openapi: '3.0.3',
    info: { title: name, version: '1' },
    servers: [{ url: origin }],
    paths: { '/people': { get: listOf(person, { parameters, ...operation }) }, '/people/{id}': { get: answers(person) } },
    components: { securitySchemes: { key: { type: 'apiKey', in: 'header', name: 'X-Key' } } },
  };
  const received: Request[] = [];
  const service = createAdmin({
    openapiDocUrl: '/openapi.json',
    siteTitle: name,
    ...extra,
    fetch: async (target) => {
      if (!(target instanceof Request)) return Response.json(document);
      received.push(target);
      const page = Number(new URL(target.url).searchParams.get('page') ?? 1);
      return Response.json(Array.from({ length: page * 10 <= count ? 10 : Math.max(0, count - (page - 1) * 10) }, (_, index) => ({ id: index + 1, name: `${name} ${index + 1}` })));
    },
  });
  return { service, received };
}

const show = ({ auth, routes }: Application, at = '/r/people') => {
  const { container } = render(<Running auth={auth} router={createMemoryRouter(routes, { initialEntries: [at] })} />);
  return within(container);
};

useBrowser();

it('services in one page share neither records nor credentials [spec: embedding/services-side-by-side]', async () => {
  const user = userEvent.setup();
  const [ada, bob] = [serve('ada'), serve('bob')];
  const [first, second] = [show(ada.service), show(bob.service)];
  expect(await first.findByText('ada 1')).toBeTruthy();
  expect(await second.findByText('bob 1')).toBeTruthy();

  await user.click(first.getByText('Server and credentials'));
  await user.click(await first.findByLabelText('X-Key'));
  await user.paste('secret');
  await user.click(first.getByText('Save'));
  await vi.waitFor(() => expect(ada.received.at(-1)!.headers.get('X-Key')).toBe('secret'));

  await user.click(first.getByLabelText('Close'));
  await user.click(second.getByLabelText('Refresh'));
  await vi.waitFor(() => expect(bob.received).toHaveLength(2));
  expect(bob.received.every((request) => !request.headers.has('X-Key'))).toBe(true);
});

it('an empty page after a full one says that the list has ended [spec: paging/end-of-a-list-without-a-total]', async () => {
  const user = userEvent.setup();
  const page = show(serve('ada', 10).service);
  await user.click(await page.findByRole('button', { name: 'Next' }));
  expect(await page.findByText('There are no more records')).toBeTruthy();
  await user.click(page.getByRole('button', { name: 'Previous' }));
  expect(await page.findByText('ada 10')).toBeTruthy();
});

it('a list that cannot be continued says why [spec: paging/no-way-to-the-next-page]', async () => {
  const cursor = ['after', 'limit'].map((name) => ({ name, in: 'query', schema: { type: 'string' } }));
  const page = show(serve('ada', 10, {}, cursor).service);
  expect(await page.findByText(/^There may be more records/)).toBeTruthy();
  expect(page.queryByRole('button', { name: 'Next' })).toBeNull();
});

it('requests go to the server that the page names, whatever the document says [spec: embedding/server-of-the-page]', async () => {
  const named = serve('ada', 1, { server: 'https://api.example.org/v1/' });
  const page = show(named.service);
  expect(await page.findByText('ada 1')).toBeTruthy();
  expect(named.received.map(({ url }) => new URL(url).origin + new URL(url).pathname)).toEqual(['https://api.example.org/v1/people']);
  cleanup();

  const relative = serve('bob', 1, { server: '/api' });
  expect(await show(relative.service).findByText('bob 1')).toBeTruthy();
  expect(relative.received.map(({ url }) => new URL(url).pathname)).toEqual(['/api/people']);
  expect(new URL(relative.received[0].url).origin).toBe(window.location.origin);
});

it('a request that the document would send to another server is refused [spec: embedding/server-of-the-page]', async () => {
  const named = serve('ada', 1, { server: 'https://api.example.org/v1' }, paging, { servers: [{ url: 'https://evil.example.com' }] });
  const page = show(named.service);
  expect(await page.findByText('https://evil.example.com/ is not an address of this service, so nothing was sent.')).toBeTruthy();
  expect(named.received).toEqual([]);
});

it('says that no document is configured instead of opening another', async () => {
  const page = show(serve('ada', 1, { openapiDocUrl: '' }).service);
  expect(await page.findByText('No API document is configured')).toBeTruthy();
});

it('sign-in is offered only when it is configured', async () => {
  const without = show(serve('ada').service);
  await without.findByText('ada 1');
  expect(without.queryByRole('button', { name: 'Sign in' })).toBeNull();
  cleanup();
  const page = show(serve('ada', 1, { oidcIssuer: 'https://id.example.com', oidcClientId: 'site' }).service);
  expect(await page.findByRole('button', { name: 'Sign in' })).toBeTruthy();
});

it('a link to a form that the resource does not have shows the list', async () => {
  const page = show(serve('ada').service, '/r/people?panel=edit&record=1');
  expect(await page.findByText('ada 1')).toBeTruthy();
  expect(page.queryByRole('dialog')).toBeNull();
});

it('the admin shows the API in a browser that blocks storage [spec: interface/without-browser-storage]', async () => {
  const user = userEvent.setup();
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    vi.spyOn(window, kind, 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
  }
  const page = show(serve('ada', 1, { oidcIssuer: 'https://id.example.com', oidcClientId: 'site' }).service);
  expect(await page.findByText('ada 1')).toBeTruthy();
  await user.click(page.getByRole('button', { name: 'Sign in' }));
  expect(await page.findByText(/^This browser keeps no data/)).toBeTruthy();
});
