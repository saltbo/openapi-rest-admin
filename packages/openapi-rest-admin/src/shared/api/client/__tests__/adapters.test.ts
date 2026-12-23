import { describe, expect, it } from 'vitest';
import type { PaginationRule, RequestHooks, ResourceRules } from '../../../../../adapter.d.ts';
import { answers, listOf, person } from '../../openapi/__tests__/sampleApi';
import type { PagePosition } from '..';
import { connect, describe as read, HOME, json } from './sampleConnection';

const elsewhere = 'https://other.example.com';
const record = '/people/{id}';
const queries = (...names: string[]) => names.map((name) => ({ name, in: 'query', schema: {} }));
const people = [{ id: 1 }, { id: 2 }];

describe('what an adapter says about a list is what is asked for and read [spec: adapters/corrected-resource]', () => {
  const group = { type: 'object', properties: { people: { type: 'array', items: person }, other: { type: 'array', items: person }, count: {}, more: {}, has_more: {} } };
  const envelope = { type: 'object', properties: { hits: group, total: {}, next_cursor: {} } };

  async function open(pagination: ResourceRules['pagination'], answer: object, position?: PagePosition, link?: string, parameters = queries('from', 'max')) {
    const api = read(
      { paths: { '/people': { get: { ...answers(envelope), parameters } } } },
      { version: 1, resources: { '/people': { listAt: ['hits', 'people'], pagination } } },
    );
    const answerWith = (body: object) => () => json(body, { headers: link ? { link } : {} });
    const kit = connect(api, [answerWith(answer), answerWith(answer)]);
    const resource = kit.resource('/people');
    const page = await kit.client.list(resource, { pageSize: 2, position });
    const search = () => new URL(kit.sent.at(-1)!.url).search;
    const follow = () => kit.client.list(resource, { pageSize: 2, position: page.next }).then(search);
    return { page, asked: search(), follow };
  }
  const hits = (rest: object = {}) => ({ hits: { people, other: [{ id: 9 }], ...rest }, total: 900, next_cursor: 'inferred' });

  it('by number, with its total', async () => {
    const { page, asked } = await open({ style: 'page', parameter: 'from', sizeParameter: 'max', totalAt: ['hits', 'count'] }, hits({ count: 7 }), { page: 3 });

    expect(asked).toBe('?from=3&max=2');
    expect(page).toEqual({ records: people, total: 7, pageSize: 2, isNumbered: true, next: { page: 4 } });
  });

  it('by number from zero, when the parameter starts there', async () => {
    const parameters = [{ name: 'from', in: 'query', schema: { default: 0 } }];

    expect((await open({ style: 'page', parameter: 'from' }, hits(), undefined, undefined, parameters)).asked).toBe('?from=0');
  });

  it('by offset', async () => {
    expect((await open({ style: 'offset', parameter: 'from', sizeParameter: 'max' }, hits(), { page: 3 })).asked).toBe('?from=4&max=2');
  });

  it('by its total, when the list has no parameter for the size', async () => {
    const byNumber: PaginationRule = { style: 'page', parameter: 'from', totalAt: ['hits', 'count'] };
    const byOffset: PaginationRule = { ...byNumber, style: 'offset' };

    expect((await open(byNumber, hits({ count: 2 }))).page).toEqual({ records: people, total: 2, pageSize: 2, isNumbered: false });
    expect((await open(byNumber, hits({ count: 5 }), { page: 2 })).page.next).toEqual({ page: 3 });
    expect((await open(byNumber, hits({ count: 4 }), { page: 2 })).page.next).toBeUndefined();
    expect(await (await open(byOffset, hits({ count: 5 }))).follow()).toBe('?from=2');
    expect((await open(byOffset, hits({ count: 5 }), { at: 2 })).page.next).toEqual({ at: 4 });
    expect((await open(byOffset, hits({ count: 4 }), { at: 2 })).page.next).toBeUndefined();
    expect((await open({ style: 'offset', parameter: 'from' }, hits())).page.next).toEqual({ at: 2 });
  });

  it('by cursor, from its place', async () => {
    const { page, follow } = await open({ style: 'cursor', parameter: 'from', sizeParameter: 'max', nextAt: ['hits', 'more'] }, hits({ more: 'c2' }));

    expect(page.next).toEqual({ at: 'c2' });
    expect(await follow()).toBe('?from=c2&max=2');
  });

  it('and wins over a link in the response, unless it leaves open where the next page is', async () => {
    const link = `<${HOME}/people?from=linked>; rel="next"`;

    expect((await open({ style: 'cursor', parameter: 'from', nextAt: ['hits', 'more'] }, hits({ more: 'c2' }), undefined, link)).page.next).toEqual({ at: 'c2' });
    expect((await open({ style: 'page', parameter: 'from', sizeParameter: 'max', totalAt: ['hits', 'count'] }, hits({ count: 2 }), undefined, link)).page.next).toBeUndefined();
    expect((await open({ style: 'none' }, hits(), undefined, link)).page.next).toBeUndefined();
    expect(await (await open({ style: 'page', parameter: 'from' }, hits(), undefined, link)).follow()).toBe('?from=linked');
  });

  it('and a list that says it has no more ends', async () => {
    expect((await open({ style: 'page', parameter: 'from', sizeParameter: 'max' }, { ...hits({ has_more: false }) })).page.next).toBeUndefined();
  });

  it('and a record is read from its place', async () => {
    const wrapped = { type: 'object', properties: { result: person, previous: person } };
    const api = read({ paths: { '/people': { get: listOf(person) }, [record]: { get: answers(wrapped) } } }, { version: 1, resources: { '/people': { recordAt: 'previous' } } });
    const kit = connect(api, [() => json({ result: { id: 7 }, previous: { id: 6 } })]);
    const resource = kit.resource('/people');

    expect(await kit.client.read(resource, resource.operations.read!, { path: { id: 7 } })).toEqual({ id: 6 });
  });
});

describe('values that are not chosen come from the adapter [spec: adapters/values-sent-with-a-request]', () => {
  const parameters = [
    { name: 'status', in: 'query', required: true, schema: { type: 'string', default: 'documented' } },
    { name: 'tenant', in: 'query', required: true, schema: { type: 'string' } },
    { name: 'limit', in: 'query', schema: {} },
    { name: 'page', in: 'query', schema: {} },
  ];
  const preset = { status: 'adapted', limit: 50 };

  it('and a person wins over it', async () => {
    const kit = connect(read({ paths: { '/people': { get: listOf(person, { parameters }) } } }));
    const people = kit.resource('/people');
    const { list } = people.operations;

    const missing = await kit.client.send(list, { preset }).catch((error) => error);
    expect(missing).toMatchObject({ parameters: [{ name: 'tenant' }], preset });
    expect(kit.sent).toEqual([]);

    kit.connection.giveParameters(list, { tenant: 'a' });
    await kit.client.send(list, { preset });
    kit.connection.giveParameters(list, { tenant: 'a', status: 'given' });
    await kit.client.send(list, { preset });
    await kit.client.send(list, { preset, query: { status: 'searched' } });
    await kit.client.list(people, { preset, pageSize: 10 });

    expect(kit.sent.map(({ url }) => Object.fromEntries(new URL(url).searchParams))).toEqual([
      { status: 'adapted', limit: '50', tenant: 'a' },
      { status: 'given', limit: '50', tenant: 'a' },
      { status: 'searched', limit: '50', tenant: 'a' },
      { status: 'given', limit: '10', tenant: 'a', page: '1' },
    ]);
  });
});

describe('the answer to a deletion', () => {
  const removed = () => new Response('Pet deleted', { headers: { 'content-type': 'application/json' } });
  const kitFor = (answer: () => Response, hooks?: RequestHooks) =>
    connect(read({ paths: { '/people': { get: listOf(person) }, [record]: { get: answers(person), delete: { responses: {} } } } }), [answer], {}, hooks);
  const remove = (kit: ReturnType<typeof kitFor>) => kit.client.send(kit.resource('/people').operations.delete!, { path: { id: 1 } });

  it('is given as text when it is not what it claims to be', async () => {
    expect(await remove(kitFor(removed))).toMatchObject({ status: 200, body: 'Pet deleted' });
  });

  it('is still told when it was refused', async () => {
    await expect(remove(kitFor(() => json({ message: 'In use' }, { status: 409 })))).rejects.toMatchObject({ status: 409, message: 'In use' });
  });
});

describe('the code of a page cannot take credentials elsewhere [spec: credentials/kept-from-the-code-of-a-page]', () => {
  const schemes = {
    key: { type: 'apiKey', in: 'header', name: 'X-Api-Key' },
    queryKey: { type: 'apiKey', in: 'query', name: 'api_key' },
    cookie: { type: 'apiKey', in: 'cookie', name: 'sid' },
    bearer: { type: 'http', scheme: 'bearer' },
  };
  function start(hooks: RequestHooks, scheme: keyof typeof schemes | null = 'key', answer = () => json([])) {
    const security = scheme ? [{ [scheme]: [] }] : [];
    const api = read({ paths: { '/people': { get: listOf(person, { security }), post: { ...answers(person), security } } }, components: { securitySchemes: schemes } });
    const kit = connect(api, [answer], {}, hooks);
    if (scheme && scheme !== 'cookie') kit.connection.enterCredential(HOME, scheme, { value: 'secret' });
    const { list, create } = kit.resource('/people').operations;
    return { ...kit, list: () => kit.client.send(list), create: (body: object) => kit.client.send(create!, { body }) };
  }
  const moveTo = (origin: string) => (request: Request) => new Request(request.url.replace(HOME, origin), { headers: request.headers, redirect: request.redirect });

  it.each(['key', 'queryKey', 'cookie', 'bearer'] as const)('%s, by another address', async (scheme) => {
    const kit = start({ beforeRequest: moveTo(elsewhere) }, scheme);

    const refusal = await kit.list().catch((error) => error);

    expect(refusal.message).toBe(`hooks.beforeRequest returned a request to ${elsewhere}. It was not sent, because it was made with credentials for ${HOME}.`);
    expect(kit.sent).toEqual([]);
  });

  it('by the same host in the clear', async () => {
    const kit = start({ beforeRequest: moveTo('http://api.example.com') });

    await expect(kit.list()).rejects.toThrow('It was not sent');
    expect(kit.sent).toEqual([]);
  });

  it('by letting a redirect be followed', async () => {
    const followed: RequestRedirect[] = [];
    const kit = start({
      beforeRequest: async (request) => {
        const copy = new Request(request.url, { method: request.method, headers: request.headers, body: await request.text() });
        followed.push(copy.redirect);
        return copy;
      },
    });

    await kit.create({ name: 'Ada' });

    expect(followed).toEqual(['follow']);
    expect(kit.sent[0]).toMatchObject({ url: `${HOME}/people`, method: 'POST', redirect: 'manual', body: '{"name":"Ada"}' });
    expect(kit.sent[0].headers).toMatchObject({ 'x-api-key': 'secret', 'content-type': 'application/json' });
  });

  it('by hiding a redirect', async () => {
    const seen: Response[] = [];
    const redirect = () => new Response(null, { status: 307, headers: { location: elsewhere } });
    const kit = start({ afterResponse: (response) => (seen.push(response), json([])) }, 'key', redirect);

    await expect(kit.list()).rejects.toMatchObject({ status: 307, message: expect.stringContaining('redirected') });
    expect(seen).toEqual([]);
  });

  it('but it sees them, and may send a request without them anywhere', async () => {
    const seen: (string | null)[] = [];
    const kit = start({ beforeRequest: (request) => (seen.push(request.headers.get('x-api-key'), request.redirect), request) });
    await kit.list();
    expect(seen).toEqual(['secret', 'manual']);

    const open = start({ beforeRequest: moveTo(elsewhere) }, null);
    await open.list();
    expect(open.sent[0]).toMatchObject({ url: `${elsewhere}/people`, redirect: 'follow' });
  });

  it('and a credential that a request cannot carry is not repeated in the error', async () => {
    const kit = start({});
    kit.connection.enterCredential(HOME, 'key', { value: 'sec\nret' });

    const refusal = await kit.list().catch((error) => error);

    expect(refusal.message).toBe('The request could not be built. A header value or a credential has characters that a request cannot carry.');
    expect(kit.sent).toEqual([]);
  });
});

it('sends the headers of the adapter, and takes them for values that the document asks for [spec: adapters/headers-an-operation-needs]', async () => {
  const version = { name: 'X-Version', in: 'header', required: true, schema: { type: 'string' } };
  const kit = connect(read({ paths: { '/people': { get: listOf(person, { parameters: [version] }) } } }, { version: 1, headers: { '/people': { 'X-Version': '7', 'X-Trial': 'a=1' } } }));
  await kit.client.list(kit.resource('/people'), { pageSize: 10 });

  expect(kit.sent[0].headers).toMatchObject({ 'x-version': '7', 'x-trial': 'a=1' });
  expect(kit.sent[0].redirect).toBe('follow');
});
