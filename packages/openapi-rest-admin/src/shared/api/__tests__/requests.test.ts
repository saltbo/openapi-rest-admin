import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RequestHooks } from '../../../../adapter.d.ts';
import { openApi, pageUnder, parentRecordOf, prepareRequest, recordPage, type Resource } from '..';
import { OpenAPIDocumentParser } from '../OpenAPIDocumentParser';
import { answers, listOf, person, readPaths, resourceAt } from '../openapi/__tests__/sampleApi';

const done = { responses: { 204: { description: 'Done' } } };
const state = { name: 'state', in: 'query', schema: { type: 'string' } };
const paths = {
  '/people': { get: listOf(person, { parameters: [state] }), post: done },
  '/people/{id}': { get: answers(person), put: done },
  '/people/{personId}/pets': { get: listOf(person) },
  '/people/{ownerId}/pets/{petId}': { get: answers(person) },
  '/removals/{key}': { delete: done },
  '/people/{id}/invitation': { post: done },
};
const adapter = {
  version: 1,
  resources: {
    '/people': {
      operations: { list: { query: { state: 'open' } }, delete: 'DELETE /removals/{key}' },
      actions: { invite: { operation: 'POST /people/{id}/invitation' } },
    },
  },
};
const document = { openapi: '3.1.0', info: { title: 'Sample', version: '1' }, servers: [{ url: 'https://api.example.com' }], paths };

const respond = (...responses: Response[]) => vi.stubGlobal('fetch', vi.fn(async () => responses.shift()!));
afterEach(() => vi.unstubAllGlobals());

describe('a request', () => {
  let people: Resource;
  let pets: Resource;
  beforeAll(() => {
    const api = readPaths(paths, {}, adapter);
    people = resourceAt(api, '/people');
    pets = resourceAt(api, '/people/{personId}/pets');
  });
  const options = (...given: Parameters<typeof prepareRequest>) => prepareRequest(...given).options;

  it('carries the values of the adapter and of the address', () => {
    expect(options(people, 'list', '/people')).toEqual({ path: {}, preset: { state: 'open' } });
    expect(options(people, 'read', '/people/a%2Fb')).toEqual({ path: { id: 'a/b' }, preset: {} });
    expect(options(pets, 'list', '/people/7')).toEqual({ path: { personId: '7' }, preset: {} });
    expect(options(pets, 'read', '/people/7/pets/3')).toEqual({ path: { ownerId: '7', petId: '3' }, preset: {} });
  });

  it('names the record as its operation asks for it', () => {
    expect(options(people, 'replace', '/people', { id: 7 }).path).toEqual({ id: '7' });
    expect(options(people, 'delete', '/people', { id: 7 }).path).toEqual({ key: '7' });
    expect(options(people, people.actions[0], '/people', { id: 7 })).toEqual({ path: { id: '7' }, preset: {} });
  });

  it('gives a list at another address the values that the resource asks for [spec: adapters/list-at-another-address]', () => {
    const elsewhere = { '/users/{user}/repos': { get: listOf(person) }, '/repos/{owner}/{repo}': { get: answers(person) } };
    const rules = { version: 1, resources: { '/repos/{user}': { operations: { list: 'GET /users/{user}/repos', read: 'GET /repos/{owner}/{repo}' }, identifier: 'name' } } };
    const repos = resourceAt(readPaths(elsewhere, {}, rules), '/repos/{user}');

    expect(options(repos, 'list', '/repos/ada').path).toMatchObject({ user: 'ada' });
    expect(options(repos, 'read', '/repos/ada/engine').path).toEqual({ owner: 'ada', repo: 'engine' });
  });

  it('is refused when the resource has no such operation or the record no identifier', () => {
    expect(() => options(people, 'update', '/people')).toThrow("Resource '/people' has no update operation");
    expect(() => options(people, 'delete', '/people', { name: 'Ada' })).toThrow("the record has no value for 'id'");
    expect(() => options({ ...people, identifier: { recognized: false, reason: 'no-matching-field', message: 'No field.' } }, 'delete', '/people', {})).toThrow('No field.');
  });

  it('for a record comes from the page of the record', () => {
    expect(recordPage(people, '/people', { id: 7 })).toBe('/people/7');
    expect(recordPage(pets, '/people/7', { id: 3 })).toBe('/people/7/pets/3');
    expect(() => recordPage({ ...people, recordAddress: null }, '/people', { id: 7 })).toThrow('has no operation that reads one record');
  });
});

describe('an adapter', () => {
  const documentText = JSON.stringify(document);

  it('can be the address of a YAML file', async () => {
    respond(new Response('version: 1\nresources:\n  /people: { hidden: Not needed }'), new Response(documentText));
    const parser = new OpenAPIDocumentParser();
    await parser.parseDocument('/openapi.json', '/adapter.yaml');

    expect(fetch).toHaveBeenNthCalledWith(1, `${window.location.origin}/adapter.yaml`);
    expect(parser.getResource('/people')).toBeNull();
  });

  it('that cannot be read or does not fit is refused as such', async () => {
    const parse = (given: string | object) => new OpenAPIDocumentParser().parseDocument(document, given);

    respond(new Response('', { status: 404, statusText: 'Not Found' }), new Response('{'));
    await expect(parse('/adapter.json')).rejects.toThrow('Failed to fetch the adapter /adapter.json: 404 Not Found');
    await expect(parse('/adapter.json')).rejects.toThrow('Failed to read the adapter /adapter.json');
    await expect(parse({ version: 2 })).rejects.toThrow(/^The adapter has mistakes:\nadapter#\/version/);
  });

  it('gives a record its page and counts its actions', async () => {
    const parser = new OpenAPIDocumentParser();
    await parser.parseDocument(document, adapter);

    expect(parser.locate('/people/7')).toMatchObject({ resource: { id: '/people' }, showsRecord: true });
    expect(parser.getResourceStatistics()).toMatchObject({ totalOperations: 8, unassignedOperations: 0 });
  });
});

describe('the code of a page', () => {
  const start = async (hooks: RequestHooks) => {
    const supplied = vi.fn(async (_: string | URL | Request) => new Response(JSON.stringify(document)));
    const source = { openapiDocUrl: '/openapi.json', adapter: adapter as never, hooks, fetch: supplied };
    const { parser, client } = await openApi(source, { tokenFor: () => undefined });
    const people = parser.getTopLevelResources()[0];
    const replace = (body: object) => {
      const { operation, options } = prepareRequest(people, 'replace', '/people', { id: 7 });
      return client.send(operation, { ...options, body });
    };
    return { replace, supplied };
  };

  it('changes the request and the response [spec: adapters/requests-changed-by-code]', async () => {
    const { replace, supplied } = await start({
      beforeRequest: async (request, operation) => {
        const headers = new Headers(request.headers);
        headers.set('X-Signature', `${operation.method} ${operation.path} ${await request.clone().text()}`);
        return new Request(request, { headers });
      },
      afterResponse: async (response, operation) => Response.json({ ...(await response.json()).payload, name: operation.path }),
    });
    supplied.mockResolvedValue(Response.json({ payload: { id: 7 } }));

    expect((await replace({ name: 'Ada' })).body).toEqual({ id: 7, name: '/people/{id}' });
    const [sent] = supplied.mock.calls[1] as [Request];
    expect(sent.url).toBe('https://api.example.com/people/7');
    expect(sent.headers.get('X-Signature')).toBe('PUT /people/{id} {"name":"Ada"}');
    expect(await sent.json()).toEqual({ name: 'Ada' });
  });

  it('must give back what is sent and what is read', async () => {
    const forgetsRequest = await start({ beforeRequest: (() => undefined) as never });
    await expect(forgetsRequest.replace({ name: 'Ada' })).rejects.toThrow('hooks.beforeRequest must return a Request');

    const forgetsResponse = await start({ afterResponse: (() => undefined) as never });
    forgetsResponse.supplied.mockResolvedValue(Response.json({ id: 7 }));
    await expect(forgetsResponse.replace({ name: 'Ada' })).rejects.toThrow('hooks.afterResponse must return a Response');
  });
});

it('goes from a record whose address ends in a format to what belongs to it, and back [spec: browsing/format-in-the-address]', () => {
  const api = readPaths({
    '/accounts.json': { get: listOf(person) },
    '/accounts/{id}.json': { get: answers(person) },
    '/accounts/{accountId}/calls.json': { get: listOf(person) },
  });
  const calls = resourceAt(api, '/accounts/{accountId}/calls.json');

  expect(pageUnder(calls, '/accounts/a%2F1.json')).toBe('/accounts/a%2F1/calls.json');
  expect(parentRecordOf(calls, '/accounts/a%2F1/calls.json')).toEqual({ name: 'a/1', page: '/accounts/a%2F1.json' });
  expect(parentRecordOf(calls, '/accounts/{accountId}/calls.json')).toBeUndefined();
  expect(parentRecordOf(resourceAt(api, '/accounts.json'), '/accounts.json')).toBeUndefined();
});
