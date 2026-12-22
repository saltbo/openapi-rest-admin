import { cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { Admin, routesOf } from '../Admin';
import { createService, type ServiceConfig } from '../service';

const paging = [
  { name: 'page', in: 'query', schema: { type: 'integer' } },
  { name: 'limit', in: 'query', schema: { type: 'integer' } },
];

function serve(name: string, count = 1, extra: Partial<ServiceConfig> = {}, parameters = paging) {
  const origin = `https://${name}.example.com`;
  const document = {
    openapi: '3.0.3',
    info: { title: name, version: '1' },
    servers: [{ url: origin }],
    paths: { '/people': { get: listOf(person, { parameters }) }, '/people/{id}': { get: answers(person) } },
    components: { securitySchemes: { key: { type: 'apiKey', in: 'header', name: 'X-Key' } } },
  };
  const received: Request[] = [];
  const service = createService({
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

const show = (service: ReturnType<typeof createService>, at = '/r/people') => {
  const { container } = render(<Admin router={createMemoryRouter(routesOf(service), { initialEntries: [at] })} />);
  return within(container);
};

const { jsdom } = globalThis as unknown as { jsdom: { window: { FormData: typeof FormData } } };
const NodeRequest = globalThis.Request;

class RequestWithoutJsdomSignal extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, { ...init, signal: undefined });
  }
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal('FormData', jsdom.window.FormData);
  vi.stubGlobal('Request', RequestWithoutJsdomSignal);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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
