import { cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Adapter } from '../../../adapter.d.ts';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { useBrowser } from './browser';
import { serve, show } from './service';

const gives = (mediaType: string, schema: object = {}) => ({ responses: { 200: { description: 'OK', content: { [mediaType]: { schema } } } } });

function open(operations: object, answer: (request: Request) => Response, at: string) {
  const hooks = { afterResponse: async (given: Response, { path }: { path: string }) => (path === '/people' ? given : answer(received.at(-1)!)) };
  const { service, received } = serve('ada', 7, { hooks }, [], {}, operations);
  return { page: show(service, at), user: userEvent.setup(), requests: () => received.map(({ url }) => new URL(url).pathname) };
}

useBrowser();

it('a text is shown as it is, and markup stays text [spec: answers/text-in-the-page]', async () => {
  const { page } = open({ '/motto': { get: gives('text/html') } }, () => new Response('<b>Keep it</b> simple', { headers: { 'content-type': 'text/html' } }), '/r/motto');

  expect(await page.findByText('<b>Keep it</b> simple')).toBeTruthy();
  expect(page.queryByText(/document does not say/)).toBeNull();
});

it('a text that calls itself JSON is shown as it is, and is a problem for a list [spec: answers/text-called-json]', async () => {
  const loggedOut = () => new Response('User logged out', { headers: { 'content-type': 'application/json' } });
  const login = { get: { responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'integer' } } } } } } };
  const { page } = open({ '/login': login }, loggedOut, '/r/login');
  expect(await page.findByText('User logged out')).toBeTruthy();
  cleanup();

  const list = open({ '/teams': { get: listOf(person) } }, loggedOut, '/r/teams');
  expect(await list.page.findByText('The response could not be read as JSON.')).toBeTruthy();
});

it('a list that is still being prepared says so, and can be asked for again [spec: requests/list-in-preparation]', async () => {
  const answers = [Response.json({}, { status: 202 }), Response.json([{ id: 7, name: 'Grace' }])];
  const { page, user } = open({ '/stats': { get: listOf(person) } }, () => answers.shift()!, '/r/stats');
  expect(await page.findByText('The API is still preparing this')).toBeTruthy();
  expect(page.queryByRole('alert')).toBeNull();

  await user.click(page.getByRole('button', { name: 'Try again' }));
  expect(await page.findByText('Grace')).toBeTruthy();
});

it('a file is fetched when it is downloaded, and saved under its name [spec: answers/file-with-its-name]', async () => {
  const saved: string[] = [];
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:report', revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved.push(this.download);
  });
  const file = () => new Response('%PDF', { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="ada.pdf"' } });
  const { page, user, requests } = open({ '/people/{id}/report': { get: gives('application/pdf') } }, file, '/r/people/1/report');
  const download = await page.findByRole('button', { name: 'Download' });
  expect(requests()).not.toContain('/people/1/report');

  await user.click(download);
  expect(await page.findByRole('link', { name: 'Save ada.pdf' })).toBeTruthy();
  expect(saved).toEqual(['ada.pdf']);
  expect(requests()).toContain('/people/1/report');
});

it.each([
  [204, 'Yes'],
  [404, 'No'],
])('an answer without content and with %s says %s [spec: answers/yes-or-no]', async (status, word) => {
  const { page } = open({ '/people/{id}/starred': { get: { responses: { 204: { description: 'Yes' }, 404: { description: 'No' } } } } }, () => new Response(null, { status }), '/r/people/1/starred');

  expect(await page.findByText(word)).toBeTruthy();
});

it('a check that is refused is no "No" [spec: answers/yes-or-no]', async () => {
  const { page } = open({ '/starred': { get: { responses: { 204: { description: 'Yes' } } } } }, () => Response.json({ message: 'Sign in first' }, { status: 401 }), '/r/starred');

  expect(await page.findByText('Sign in first')).toBeTruthy();
  expect(page.queryByText('No')).toBeNull();
});

it.each([
  ['values', () => Response.json({ state: 'well' }), 'well'],
  ['a text', () => new Response('all well', { headers: { 'content-type': 'text/plain' } }), 'all well'],
  ['nothing', () => new Response(null, { status: 200 }), 'The API answered without any content.'],
])('an answer without a description is shown as it comes: %s [spec: answers/not-described]', async (_, answer, shown) => {
  const { page } = open({ '/health': { get: { responses: { 200: { description: 'OK' } } } } }, answer, '/r/health');

  expect(await page.findByText(shown)).toBeTruthy();
  expect(page.getByText(/The document does not say what this answers/)).toBeTruthy();
});

it('a file that is kept elsewhere can be opened at the API [spec: answers/kept-elsewhere]', async () => {
  const fetch = async (target: string | URL | Request) => {
    if (target instanceof Request) throw new TypeError('blocked');
    return Response.json({ openapi: '3.0.3', info: { title: 'Sample', version: '1' }, servers: [{ url: 'https://api.example.com' }], paths: { '/archive/{name}': { get: { responses: { 302: { description: 'Elsewhere' } } } } } });
  };
  const { createAdmin } = await import('../Admin');
  const page = show(createAdmin({ openapiDocUrl: '/openapi.json', fetch }), '/r/archive/a');
  await userEvent.click(await page.findByRole('button', { name: 'Download' }));

  const link = await page.findByRole('link', { name: 'Open at the API' });
  expect(link.getAttribute('href')).toBe('https://api.example.com/archive/a');
  expect(link.getAttribute('rel')).toContain('noreferrer');
});

it('plain values are the rows of one column [spec: resources/plain-values]', async () => {
  const names = answers({ type: 'array', items: { type: 'string' } });
  const { page } = open({ '/topics': { get: names } }, () => Response.json(['red', 'blue']), '/r/topics');

  expect(await page.findByRole('cell', { name: 'red' })).toBeTruthy();
  expect(page.getByRole('cell', { name: 'blue' })).toBeTruthy();
  expect(page.getAllByRole('columnheader').map(({ textContent }) => textContent)).toContain('topic');
});

it('records without a description have the columns that arrived [spec: resources/records-not-described]', async () => {
  const { page } = open({ '/things': { get: listOf({ type: 'object' }) } }, () => Response.json([{ code: 'x1', state: 'on' }]), '/r/things');

  expect(await page.findByRole('cell', { name: 'x1' })).toBeTruthy();
  expect(page.getByRole('columnheader', { name: 'state' })).toBeTruthy();
  expect(page.getByText(/does not say which fields/)).toBeTruthy();
});

it('a very large API is listed closed, with what stays out under its reason [spec: browsing/overview-of-a-large-api]', async () => {
  const many = Object.fromEntries(Array.from({ length: 201 }, (_, index) => [`/list${index}`, { get: { ...listOf(person), tags: ['lists'] } }]));
  const out = { '/changes': { get: { ...gives('text/event-stream'), summary: 'Follow changes' } }, '/other': { get: listOf(person) } };
  const { page, user } = open({ ...many, ...out }, () => new Response(), '/');
  const part = await page.findByRole('button', { name: 'Lists (201)' });
  expect(page.queryByRole('link', { name: /List7/ })).toBeNull();

  await user.click(part);
  expect((await page.findAllByRole('link', { name: /List7/ })).length).toBeGreaterThan(0);
  await user.click(page.getByRole('button', { name: /1 operation is not in this admin/ }));
  expect(await page.findByText('Follow changes')).toBeTruthy();
});

it('a rule of the adapter that finds nothing is said on the first page, and the API opens [spec: adapters/rule-that-finds-nothing]', async () => {
  const adapter: Adapter = { version: 1, leaveOut: { '/logs/*': 'They are files.' }, resources: { '/people': { title: 'Staff' } } };
  const { service } = serve('ada', 7, { adapter });
  const page = show(service, '/');

  expect(await page.findAllByRole('link', { name: /Staff/ })).not.toHaveLength(0);
  await userEvent.click(page.getByRole('button', { name: /1 rule of the adapter finds nothing/ }));
  expect(await page.findByText('adapter#/leaveOut/~1logs~1*')).toBeTruthy();
});

it('a list that comes in an envelope which the document leaves out is read where the adapter says [spec: adapters/corrected-resource]', async () => {
  const story = { type: 'object', properties: { title: { type: 'string' }, officeId: { type: 'string' }, priority: { type: 'boolean' } } };
  const answer = { '@context': { '@version': '1.1' }, stories: [{ officeId: 'LWX', title: 'Three-Day Forecast', priority: false, order: 0 }] };
  const adapter = { version: 1 as const, defaults: { listAt: '@graph' }, resources: { '/offices/{officeId}/weatherstories': { listAt: 'stories' } } };
  const { service } = serve('weather', 1, { adapter, hooks: { afterResponse: async () => Response.json(answer) } }, [], {}, { '/offices/{officeId}/weatherstories': { get: listOf(story) } });

  expect(await show(service, '/r/offices/LWX/weatherstories').findByRole('cell', { name: 'Three-Day Forecast' })).toBeTruthy();
});
