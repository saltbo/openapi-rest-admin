import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { useBrowser } from './browser';
import { serve, show } from './service';

const done = { responses: { 204: { description: 'Done' } } };

function open(operations: object, answer: () => Response, at?: string, read: () => Response | undefined = () => undefined) {
  const hooks = {
    afterResponse: async (given: Response, { method, path }: { method: string; path: string }) => {
      if (method !== 'GET') return answer();
      return path === '/people' ? given : (read() ?? Response.json({ id: 1, name: 'ada' }));
    },
  };
  const { service, received } = serve('ada', 7, { hooks }, [], {}, operations);
  const page = show(service, at);
  return { page, user: userEvent.setup(), changes: () => received.filter(({ method }) => method !== 'GET').map(({ method, url }) => `${method} ${new URL(url).pathname}`) };
}

const finished = () => new Response(null, { status: 204 });

useBrowser();

it('an action asks for what its address still needs [spec: actions/asks-for-the-address]', async () => {
  const label = { put: { ...done, summary: 'Put a label' } };
  const { page, user, changes } = open({ '/people/{id}/labels/{label}': label }, finished, '/r/people/1');
  await user.click(await page.findByRole('button', { name: 'Put a label' }));
  await user.click(await page.findByRole('button', { name: 'Run' }));
  expect(await page.findByText('Enter label.')).toBeTruthy();
  expect(changes()).toEqual([]);

  await user.type(page.getByRole('textbox'), 'a/b');
  await user.click(page.getByRole('button', { name: 'Run' }));
  await vi.waitFor(() => expect(changes()).toEqual(['PUT /people/1/labels/a%2Fb']));
});

it('what deletes everything stands apart, and only its full name lets it run [spec: actions/whole-list-not-by-accident]', async () => {
  const people = { get: listOf(person), delete: { ...done, summary: 'Delete all people' } };
  const { page, user, changes } = open({ '/people': people, '/people/import': { post: done } }, finished);
  await page.findByText('ada 1');
  expect(page.queryByRole('button', { name: 'Delete all people' })).toBeNull();
  await user.click(page.getByRole('button', { name: 'More actions' }));
  await user.click(await page.findByRole('menuitem', { name: 'Delete all people' }));

  const name = await page.findByLabelText(/^To go on, type/);
  await user.type(name, 'peopl{Enter}');
  expect(page.getByRole('button', { name: 'Run' }).hasAttribute('disabled')).toBe(true);
  await user.type(name, 'e{Enter}');
  expect(changes()).toEqual([]);
  await user.click(page.getByRole('button', { name: 'Run' }));
  await vi.waitFor(() => expect(changes()).toEqual(['DELETE /people']));
});

it('a secret in the answer stays until the person is done with it, also when the record is gone [spec: actions/answer-with-a-secret]', async () => {
  let isGone = false;
  const renewed = () => {
    isGone = true;
    return Response.json({ id: 1, token: 'only-now' });
  };
  const { page, user } = open({ '/people/{id}/renew': { post: answers(person) } }, renewed, '/r/people/1', () => (isGone ? Response.json({ message: 'Gone' }, { status: 404 }) : undefined));
  await user.click(await page.findByRole('button', { name: 'Renew' }));
  await user.click(await page.findByRole('button', { name: 'Run' }));
  expect(await page.findByText('only-now')).toBeTruthy();
  expect(await page.findByText('Gone')).toBeTruthy();
  expect(page.getByText('only-now')).toBeTruthy();
  await user.click(page.getByLabelText('Close'));
  await user.click(await page.findByRole('button', { name: 'Cancel' }));
  expect(page.getByText('only-now')).toBeTruthy();
  await user.click(page.getByRole('button', { name: 'Done' }));
  await vi.waitFor(() => expect(page.queryByText('only-now')).toBeNull());
});

it('an answer that is a file is offered to be saved [spec: actions/answer-is-a-file]', async () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:people', revokeObjectURL: () => {} }));
  const zip = { responses: { 200: { description: 'OK', content: { 'application/zip': {} } } } };
  const file = () => new Response('zip', { headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="people.zip"' } });
  const { page, user } = open({ '/people/{id}/export': { post: zip } }, file, '/r/people/1');
  await user.click(await page.findByRole('button', { name: 'Export' }));
  await user.click(await page.findByRole('button', { name: 'Run' }));
  expect((await page.findByRole('link', { name: 'Save people.zip' })).getAttribute('download')).toBe('people.zip');
});

it('a link to an action asks first [spec: actions/link-runs-nothing]', async () => {
  const { page, user, changes } = open({ '/people/{id}/send': { post: done } }, finished, '/r/people/1?panel=action%3Asend');
  const run = await page.findByRole('button', { name: 'Run' });
  await page.findByText('Send: ada');
  expect(changes()).toEqual([]);
  await user.click(run);
  await vi.waitFor(() => expect(changes()).toEqual(['POST /people/1/send']));
});

it('actions without a place are on the page of their tag [spec: actions/without-a-place]', async () => {
  const { page, user, changes } = open({ '/login': { post: { ...done, tags: ['Session'] } } }, finished, '/actions/Session');
  await user.click(await page.findByRole('button', { name: 'Login' }));
  await user.click(await page.findByRole('button', { name: 'Run' }));
  await vi.waitFor(() => expect(changes()).toEqual(['POST /login']));
});

it('more actions than a menu holds open in a panel [spec: browsing/many-actions]', async () => {
  const dozen = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`/people/{id}/act${index}`, { post: done }]));
  const { page, user } = open(dozen, finished, '/r/people/1');
  await user.click(await page.findByRole('button', { name: 'All 12 actions' }));
  expect(await page.findByText('12 actions')).toBeTruthy();
  expect(page.getByText('Act11')).toBeTruthy();
});

it('whatever changes something shows its request first [spec: actions/shows-its-request]', async () => {
  const query = [{ name: 'password', in: 'query', schema: { type: 'string' } }];
  const taking = { ...answers(person), requestBody: { content: { 'application/json': { schema: person } } } };
  const paths = {
    '/people': { get: listOf(person), post: taking, delete: { ...done, summary: 'Tidy up' } },
    '/people/{id}': { get: answers(person), put: taking, delete: done },
    '/people/{id}/labels/{label}': { put: { ...done, parameters: query, summary: 'Say hello' } },
  };
  const { page, user, changes } = open(paths, finished, '/r/people/1');
  const shows = (request: string) => page.findByText(request);
  const close = async () => user.click((await page.findAllByRole('button', { name: /^(Close|Cancel)$/ }))[0]);

  await user.click(await page.findByRole('button', { name: 'Edit' }));
  expect(await shows('PUT https://ada.example.com/people/1')).toBeTruthy();
  await close();
  await user.click(await page.findByRole('button', { name: 'Delete' }));
  expect(await shows('DELETE https://ada.example.com/people/1')).toBeTruthy();
  await close();
  await user.click(await page.findByRole('button', { name: 'Say hello' }));
  expect(await shows('PUT https://ada.example.com/people/1/labels/{label}')).toBeTruthy();
  await user.type(page.getByRole('textbox', { name: /label/i }), 'a/b');
  expect(await shows('PUT https://ada.example.com/people/1/labels/a%2Fb')).toBeTruthy();
  await user.type(page.getByLabelText(/password/i), 'hidden');
  expect(await shows('PUT https://ada.example.com/people/1/labels/a%2Fb?password=***')).toBeTruthy();
  expect(changes()).toEqual([]);
});

it.each([
  ['New', 'POST https://ada.example.com/people'],
  ['Tidy up', 'DELETE https://ada.example.com/people'],
])('on a list, %s shows its request first [spec: actions/shows-its-request]', async (name, request) => {
  const paths = { '/people': { get: listOf(person), post: { ...answers(person), requestBody: { content: { 'application/json': { schema: person } } } }, delete: { ...done, summary: 'Tidy up' } } };
  const { page, user, changes } = open(paths, finished);
  await page.findByText('ada 1');
  const button = page.queryByRole('button', { name: new RegExp(`^${name}`) });
  if (button) await user.click(button);
  else {
    await user.click(page.getByRole('button', { name: 'More actions' }));
    await user.click(await page.findByRole('menuitem', { name }));
  }

  expect(await page.findByText(request)).toBeTruthy();
  expect(changes()).toEqual([]);
});
