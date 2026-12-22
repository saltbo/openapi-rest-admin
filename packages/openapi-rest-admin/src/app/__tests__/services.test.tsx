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

function serve(name: string, count = 1, extra: Partial<Parameters<typeof createAdmin>[0]> = {}, parameters: object[] = paging, operation: object = {}, more: object = {}) {
  const origin = `https://${name}.example.com`;
  const document = {
    openapi: '3.0.3',
    info: { title: name, version: '1' },
    servers: [{ url: origin }],
    paths: { '/people': { get: listOf(person, { parameters, ...operation }) }, '/people/{id}': { get: answers(person) }, ...more },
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

it('a long list that comes whole is asked for once and shown in pages [spec: paging/whole-list-in-pages]', async () => {
  const user = userEvent.setup();
  const all = Array.from({ length: 23 }, (_, index) => ({ id: index + 1, name: `ada ${index + 1}` }));
  const ada = serve('ada', 0, { hooks: { afterResponse: () => Response.json(all) } }, []);
  const page = show(ada.service);
  expect(await page.findByText('1–10 of 23')).toBeTruthy();
  await user.click(page.getByRole('button', { name: 'Next' }));
  expect(await page.findByText('ada 11')).toBeTruthy();
  await user.selectOptions(page.getByLabelText('Records per page'), '100');
  expect(await page.findByText('ada 23')).toBeTruthy();
  await user.selectOptions(page.getByLabelText('Records per page'), '10');
  expect(await page.findByText('1–10 of 23')).toBeTruthy();
  expect(ada.received).toHaveLength(1);
});

it('a page that takes care of credentials keeps the admin from asking for them [spec: embedding/credentials-of-the-page]', async () => {
  const user = userEvent.setup();
  const page = show(serve('ada', 1, { asksForCredentials: false }).service);
  await page.findByText('ada 1');
  expect(page.queryByRole('button', { name: 'Server and credentials' })).toBeNull();
  await user.click(page.getByRole('button', { name: 'Server' }));
  expect(await page.findByText('https://ada.example.com')).toBeTruthy();
  expect(page.queryByLabelText('X-Key')).toBeNull();
});

it('a record with many actions shows the first ones, and the others in a menu [spec: browsing/many-actions]', async () => {
  const user = userEvent.setup();
  const named = (names: string[]) => Object.fromEntries(names.map((name) => [`/people/{id}/${name.toLowerCase()}`, { post: { responses: { 204: { description: 'Done' } } } }]));
  const names = async (actions: string[]) => {
    cleanup();
    const page = show(serve('ada', 1, { hooks: { afterResponse: () => Response.json({ id: 1, name: 'ada' }) } }, paging, {}, named(actions)).service, '/r/people/1');
    await page.findByRole('heading', { level: 1 });
    await vi.waitFor(() => expect(page.getByRole('button', { name: actions[0] })).toBeTruthy());
    return { page, shown: actions.filter((name) => page.queryByRole('button', { name })) };
  };
  expect((await names(['Send', 'Pay', 'Void'])).shown).toEqual(['Send', 'Pay', 'Void']);

  const { page, shown } = await names(['Send', 'Pay', 'Void', 'Copy']);
  expect(shown).toEqual(['Send', 'Pay']);
  await user.click(page.getByRole('button', { name: 'More actions' }));
  expect((await page.findAllByRole('menuitem')).map(({ textContent }) => textContent)).toEqual(['Void', 'Copy']);
  await user.click(page.getByRole('menuitem', { name: 'Copy' }));
  expect(await page.findByText('Copy: ada')).toBeTruthy();
});

it('a record is named by an identifier inside one of its objects [spec: browsing/identifier-inside-an-object]', async () => {
  const pod = { type: 'object', properties: { kind: { type: 'string' }, metadata: { type: 'object', properties: { name: { type: 'string' } } } } };
  const pods = { '/pods': { get: listOf(pod) }, '/pods/{name}': { get: answers(pod) } };
  const hooks = { afterResponse: () => Response.json([{ metadata: { name: 'web-1' } }]) };
  const page = show(serve('ada', 1, { hooks, adapter: { version: 1, defaults: { identifier: ['metadata', 'name'] } } }, [], {}, pods).service, '/r/pods');
  expect((await page.findByRole('link', { name: 'web-1' })).getAttribute('href')).toBe('/r/pods/web-1');
  expect(page.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual(['metadata.name', 'kind']);
});

it('a record is edited by the fields that the document names for replacing it [spec: editing/change-without-named-fields]', async () => {
  const user = userEvent.setup();
  const takes = (type: string, schema: object) => ({ ...answers(person), requestBody: { content: { [type]: { schema } } } });
  const record = { get: answers(person), patch: takes('application/merge-patch+json', { type: 'object' }), put: takes('application/json', person) };
  const bodies: string[] = [];
  const hooks = {
    beforeRequest: async (request: Request) => {
      if (request.method !== 'GET') bodies.push(`${request.method} ${await request.clone().text()}`);
      return request;
    },
    afterResponse: () => Response.json({ id: 1, name: 'ada', size: 3 }),
  };
  const page = show(serve('ada', 1, { hooks }, paging, {}, { '/people/{id}': record }).service, '/r/people/1');
  await user.click(await page.findByRole('button', { name: 'Edit' }));
  await user.type(await page.findByLabelText('name'), ' b');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  await vi.waitFor(() => expect(bodies).toEqual(['PUT {"id":1,"name":"ada b"}']));
});

it('what the API gives only when a record is added stays in sight until the person is done [spec: editing/given-only-once]', async () => {
  const user = userEvent.setup();
  const key = { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } };
  const post = { ...answers(key), requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' } } } } } } };
  const paths = { '/keys': { get: listOf(key), post }, '/keys/{id}': { get: answers(key) } };
  let isAdded = false;
  let answerNow = () => {};
  const answered = new Promise<void>((resolve) => (answerNow = resolve));
  const hooks = {
    afterResponse: async (_: Response, { method, path }: { method: string; path: string }) => {
      if (method === 'POST') await answered;
      if (method === 'POST') isAdded = true;
      const record = { id: 7, name: 'ci' };
      if (path === '/keys/{id}') return Response.json(record);
      return Response.json(method === 'POST' ? { ...record, secret: 'only-now' } : isAdded ? [record] : []);
    },
  };
  const page = show(serve('ada', 1, { hooks }, [], {}, paths).service, '/r/keys?panel=new');
  await user.type(await page.findByLabelText('name'), 'ci');
  await user.click(page.getByRole('button', { name: 'Create' }));
  await vi.waitFor(() => expect(page.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(true));
  await user.click(page.getByLabelText('Close'));
  answerNow();

  expect(await page.findByText('only-now')).toBeTruthy();
  await user.click(page.getByLabelText('Close'));
  await user.click(await page.findByRole('button', { name: 'Cancel' }));
  expect(page.getByText('only-now')).toBeTruthy();
  await user.click(page.getByRole('button', { name: 'Done' }));
  await vi.waitFor(() => expect(page.queryByText('only-now')).toBeNull());
  expect(await page.findByRole('link', { name: '7' })).toBeTruthy();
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

it('deleting asks for the values that the API takes for it [spec: editing/deleting-takes-values]', async () => {
  const user = userEvent.setup();
  const reason = { type: 'object', properties: { reason: { type: 'string' } } };
  const remove = { responses: { 204: { description: 'Done' } }, requestBody: { content: { 'application/json': { schema: reason } } } };
  const hooks = {
    afterResponse: async (answer: Response, { method, path }: { method: string; path: string }) => {
      if (method === 'DELETE') return new Response(null, { status: 204 });
      return path === '/people' ? answer : Response.json((await answer.json())[0]);
    },
  };
  const { service, received } = serve('ada', 1, { hooks }, paging, {}, { '/people/{id}': { get: answers(person), delete: remove } });
  const page = show(service);
  await user.click(await page.findByRole('button', { name: /^Actions for/ }));
  await user.click(await page.findByRole('menuitem', { name: 'Delete' }));
  await user.click(await page.findByLabelText('reason'));
  await user.paste('Left');
  await user.click(page.getByRole('button', { name: 'Delete' }));

  await vi.waitFor(() => expect(received.map(({ method }) => method)).toContain('DELETE'));
  expect(await received.find(({ method }) => method === 'DELETE')!.json()).toEqual({ reason: 'Left' });
  await vi.waitFor(() => expect(page.queryByLabelText('reason')).toBeNull());
});
