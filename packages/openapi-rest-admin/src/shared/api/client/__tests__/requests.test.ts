import { describe, expect, it, vi } from 'vitest';
import { hasList, openApi } from '../..';
import { answers, listOf, person, readText, listedAt } from '../../openapi/__tests__/sampleApi';
import stripe from '../../openapi/__tests__/fixtures/stripe.json?raw';
import twilio from '../../openapi/__tests__/fixtures/twilio.json?raw';
import { fillServer, readServers } from '../../openapi/servers';
import { MissingParametersError } from '..';
import { connect, describe as read, HOME, json } from './sampleConnection';

const operationWith = (extra: object, path = '/people') => read({ paths: { [path]: { get: listOf(person, extra) } } }).operations[0];
const addressOf = (target: string | URL | Request) => (target instanceof Request ? target.url : String(target));
const kitFor = (paths: object, rest: object = {}) => connect(read({ paths, ...rest }));

describe('bodies [spec: requests/body-as-declared]', () => {
  const created = (content: object) => ({
    '/people': { get: listOf(person), post: { ...answers(person), requestBody: { content } } },
  });
  const send = async (content: object, body: unknown) => {
    const kit = kitFor(created(content));
    await kit.client.send(kit.resource('/people').operations.create!, { body });
    return kit.sent[0];
  };

  it.each([
    ['application/json', 'application/json'],
    ['application/merge-patch+json', 'application/merge-patch+json'],
    ['*/*', 'application/json'],
  ])('%s is sent as JSON', async (declared, contentType) => {
    const request = await send({ [declared]: { schema: person } }, { id: 1, name: null });

    expect(request).toMatchObject({ method: 'POST', body: '{"id":1,"name":null}' });
    expect(request.headers).toMatchObject({ 'content-type': contentType, accept: 'application/json' });
  });

  it('a response is asked for in the form that is read [spec: resources/flat-records-preferred]', async () => {
    const content = { 'application/geo+json': { schema: {} }, 'application/ld+json': { schema: { type: 'array', items: person } } };
    const kit = kitFor({ '/people': { get: { responses: { 200: { content } } } } });
    await kit.client.send(kit.resource('/people').operations.list);

    expect(kit.sent[0].headers.accept).toBe('application/ld+json');
  });

  it('a record is never sent as a list of changes', async () => {
    const request = await send({ 'application/json-patch+json': { schema: {} }, 'application/merge-patch+json': { schema: person } }, { id: 1 });

    expect(request.headers['content-type']).toBe('application/merge-patch+json');
  });

  it('a form declares how each field is written', async () => {
    const encoding = { nested: { style: 'deepObject', explode: true }, joined: { explode: false }, open: { allowReserved: true } };
    const body = {
      plain: 'a b&c', number: 0, flag: false, empty: '', missing: undefined, none: null, list: ['x', 'y'], object: { a: 1 },
      nested: { a: { b: 1 }, items: [{ id: 'x' }], none: null }, joined: ['x', 'y'], open: 'a/b',
    };

    const request = await send({ 'application/x-www-form-urlencoded': { schema: person, encoding } }, body);

    expect(request.headers['content-type']).toBe('application/x-www-form-urlencoded');
    expect(String(request.body).split('&').map(decodeURIComponent)).toEqual([
      'plain=a b&c', 'number=0', 'flag=false', 'empty=', 'list=x', 'list=y', 'object={"a":1}',
      'nested[a][b]=1', 'nested[items][0][id]=x', 'joined=x,y', 'open=a/b',
    ]);
  });

  it('a form in parts has its boundary from the browser', async () => {
    const request = await send({ 'multipart/form-data': { schema: person } }, { name: 'Ada', tags: ['a', 'b'], none: null, more: { a: 1 }, file: new Blob(['x']) });
    const form = request.body as FormData;

    expect(request.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    expect([...form.keys()]).toEqual(['name', 'tags', 'tags', 'more', 'file']);
    expect(form.getAll('tags')).toEqual(['a', 'b']);
    expect(form.get('more')).toBe('{"a":1}');
  });

  it('an object among the parts is no file [spec: requests/object-in-a-form-in-parts]', async () => {
    const file = new File(['x'], 'a "b".png', { type: 'image/png' });
    const encoding = { nested: { style: 'deepObject', explode: true } };
    const request = await send({ 'multipart/form-data': { schema: person, encoding } }, { more: { a: 1 }, nested: { b: 2 }, file });
    const form = request.body as FormData;

    expect(request.parts).toContain('name="more"\r\nContent-Type: application/json\r\n\r\n{"a":1}\r\n');
    expect(request.parts!.match(/filename=/g)).toHaveLength(1);
    expect(form.get('nested[b]')).toBe('2');
    expect(form.get('file')).toMatchObject({ name: 'a "b".png', type: 'image/png', size: 1 });
  });

  it('Stripe and Twilio receive forms', async () => {
    const stripeKit = connect(readText(stripe));
    const twilioKit = connect(readText(twilio));

    await stripeKit.client.send(stripeKit.resource('/v1/customers').operations.create!, {
      body: { name: 'Ada', address: { city: 'London' }, preferred_locales: ['en', 'fr'], metadata: { plan: 'x' } },
    });
    await twilioKit.client.send(twilioKit.resource('/2010-04-01/Accounts.json').operations.create!, { body: { FriendlyName: 'Main line' } });

    expect(stripeKit.sent[0]).toMatchObject({ url: 'https://api.stripe.com/v1/customers', method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect(decodeURIComponent(String(stripeKit.sent[0].body))).toBe('name=Ada&address[city]=London&preferred_locales[0]=en&preferred_locales[1]=fr&metadata[plan]=x');
    expect(twilioKit.sent[0]).toMatchObject({ url: 'https://api.twilio.com/2010-04-01/Accounts.json', body: 'FriendlyName=Main%20line' });
  });
});

describe('values [spec: requests/values-as-declared]', () => {
  const list = ['a b', 'c'];
  const object = { x: 1, y: 'z' };
  it.each([
    ['form', {}, list, '?v=a%20b&v=c'],
    ['joined form', { explode: false }, list, '?v=a%20b,c'],
    ['spaces', { style: 'spaceDelimited', explode: false }, list, '?v=a%20b%20c'],
    ['pipes', { style: 'pipeDelimited', explode: false }, list, '?v=a%20b|c'],
    ['form object', {}, object, '?x=1&y=z'],
    ['joined object', { explode: false }, object, '?v=x,1,y,z'],
    ['deep object', { style: 'deepObject', explode: true }, { x: { y: 1 } }, '?v%5Bx%5D%5By%5D=1'],
    ['JSON', { content: { 'application/json': { schema: {} } } }, object, '?v=%7B%22x%22%3A1%2C%22y%22%3A%22z%22%7D'],
    ['reserved characters', { allowReserved: true }, 'a/b', '?v=a/b'],
    ['encoded characters', {}, 'a/b', '?v=a%2Fb'],
    ['empty list', {}, [], ''],
  ])('%s', async (_, declared, value, search) => {
    const kit = kitFor({ '/people': { get: listOf(person, { parameters: [{ name: 'v', in: 'query', schema: {}, ...declared }] }) } });

    await kit.client.send(kit.resource('/people').operations.list, { query: { v: value } });

    expect(kit.sent[0].url).toBe(`${HOME}/people${search}`);
  });

  it.each([
    ['simple', '/people/a%2Fb/pets'],
    ['label', '/people/.a%2Fb/pets'],
    ['matrix', '/people/;id=a%2Fb/pets'],
  ])('%s in the address', async (style, path) => {
    const operation = operationWith({ parameters: [{ name: 'id', in: 'path', required: true, style, schema: {} }] }, '/people/{id}/pets');
    const kit = kitFor({});

    await kit.client.send(operation, { path: { id: 'a/b' } });

    expect(kit.sent[0].url).toBe(HOME + path);
  });
});

describe('required values [spec: requests/required-values-are-asked-for]', () => {
  const parameters = [
    { name: 'status', in: 'query', required: true, schema: { type: 'array', items: { type: 'string' } } },
    { name: 'X-Version', in: 'header', required: true, schema: {} },
    { name: 'Accept', in: 'header', required: true, schema: {} },
    { name: 'optional', in: 'query', schema: {} },
  ];

  it('are named, then sent', async () => {
    const kit = kitFor({ '/people': { get: listOf(person, { parameters }) } });
    const people = kit.resource('/people');
    const { list } = people.operations;

    const missing = await kit.client.send(list).catch((error) => error);
    expect(missing).toBeInstanceOf(MissingParametersError);
    expect(missing.message).toBe('The API needs a value for status, X-Version.');
    expect(kit.sent).toEqual([]);

    kit.connection.giveParameters(list, { status: ['new', 'sold'], 'X-Version': 2 });
    await kit.client.send(list);
    expect(kit.sent[0]).toMatchObject({ url: `${HOME}/people?status=new&status=sold`, redirect: 'manual' });
    expect(kit.sent[0].headers).toEqual({ accept: 'application/json', 'x-version': '2' });

    await kit.client.list(people, { pageSize: 5, position: { url: '/people?page=2' } });
    expect(kit.sent[1]).toMatchObject({ url: `${HOME}/people?page=2`, headers: { 'x-version': '2' } });
  });

  it('stay with the address they were given for', async () => {
    const kit = kitFor({ '/people': { get: listOf(person, { parameters }) } }, { servers: [{ url: HOME }, { url: 'https://other.example.com' }] });
    const { list } = kit.resource('/people').operations;
    kit.connection.giveParameters(list, { status: 'new', 'X-Version': 2 });

    kit.connection.selectServer({ url: 'https://other.example.com', variables: {} });

    await expect(kit.client.send(list)).rejects.toBeInstanceOf(MissingParametersError);
  });
});

describe('servers [spec: requests/choice-of-server]', () => {
  const regional = { url: 'https://{region}.example.com/{version}', variables: { region: { enum: ['eu', 'us'], description: 'Where' }, version: { default: 'v1' } } };
  const build = () =>
    kitFor(
      {
        '/people': { get: listOf(person) },
        '/files': { servers: [{ url: 'https://files.example.com' }], get: listOf(person) },
        '/logs': { servers: [{ url: 'https://files.example.com' }], get: listOf(person, { servers: [{ url: 'https://{region}.logs.example.com', variables: { region: { default: 'any' } } }] }) },
        '/pets': { get: listOf(person, { servers: [{ url: HOME }, regional] }) },
      },
      { servers: [{ url: `${HOME}/` }, regional] },
    );
  const addresses = async (kit: ReturnType<typeof build>) => {
    for (const id of ['/people', '/files', '/logs', '/pets']) await kit.client.send(kit.resource(id).operations.list);
    return kit.sent.splice(0).map((request) => request.url);
  };

  it('the first is used until another is chosen', async () => {
    const kit = build();
    const listener = vi.fn();
    kit.connection.subscribe(listener);
    expect(await addresses(kit)).toEqual([`${HOME}/people`, 'https://files.example.com/files', 'https://any.logs.example.com/logs', `${HOME}/pets`]);

    kit.connection.selectServer({ url: regional.url, variables: { region: 'eu' } });

    expect(listener).toHaveBeenCalledOnce();
    expect(kit.connection.origin).toBe('https://eu.example.com');
    expect(await addresses(kit)).toEqual(['https://eu.example.com/v1/people', 'https://files.example.com/files', 'https://eu.logs.example.com/logs', 'https://eu.example.com/v1/pets']);
  });

  it('one with a part left open is refused', async () => {
    const kit = build();

    expect(() => kit.connection.selectServer({ url: regional.url, variables: {} })).toThrow('is not complete');
    expect(kit.connection.selected.url).toBe(`${HOME}/`);

    const open = kitFor({ '/people': { get: listOf(person) } }, { servers: [{ url: `${HOME}/{tenant}` }] });
    expect(open.connection.origin).toBeUndefined();
    await expect(open.client.send(open.resource('/people').operations.list)).rejects.toThrow('is not complete');
    expect(open.sent).toEqual([]);
  });

  it.each([
    ['/v2', 'https://docs.example.com/v2'],
    ['./v2', 'https://docs.example.com/specs/v2'],
    ['v2', 'https://docs.example.com/specs/v2'],
    ['//api.example.com/v2', 'https://api.example.com/v2'],
  ])('%s is read from where the document is', (url, expected) => {
    const [server] = readServers([{ url }], 'https://docs.example.com/specs/openapi.json');

    expect(fillServer(server)).toBe(expected);
  });

  it('there has to be one', () => {
    expect(() => kitFor({}, { servers: [] })).toThrow('No servers defined in OpenAPI document');
  });
});

describe('refusals [spec: requests/reasons-in-any-shape]', () => {
  const refuse = async (answer: Response) => {
    const kit = connect(read({ paths: { '/people': { get: listOf(person) } } }), [() => answer]);
    return kit.client.send(kit.resource('/people').operations.list).catch((error) => error);
  };

  it.each([
    [{ title: 'Invalid', detail: 'Name is empty', errors: [{ pointer: '#/body/name', detail: 'is empty' }] }, 'Name is empty', [{ at: '#/body/name', message: 'is empty' }]],
    [{ title: 'Not found' }, 'Not found', []],
    [{ message: 'Validation Failed', errors: [{ field: 'title', code: 'missing' }, 'other'] }, 'Validation Failed', [{ at: 'title', message: 'missing' }, { message: 'other' }]],
    [{ error: { message: 'No such customer', param: 'id' } }, 'No such customer', []],
    [{ error: 'invalid_token', error_description: 'It expired' }, 'It expired', []],
    [{ error: 'nope' }, 'nope', []],
    [{ detail: [{ loc: ['query', 'page'], msg: 'not a number' }] }, 'not a number', [{ at: 'query.page', message: 'not a number' }]],
    [{ errors: { name: ['is short', 'is taken'] } }, 'is short', [{ at: 'name', message: 'is short' }, { at: 'name', message: 'is taken' }]],
    [{ reason: 7 }, '{"reason":7}', []],
    ['just text', 'just text', []],
  ])('%j', async (body, message, details) => {
    expect(await refuse(json(body, { status: 422, statusText: 'Unprocessable' }))).toMatchObject({ name: 'ApiError', status: 422, statusText: 'Unprocessable', message, details });
  });

  it('a page or an empty answer gives the status alone', async () => {
    const html = new Response('<h1>Bad gateway</h1>', { status: 502, statusText: 'Bad Gateway', headers: { 'content-type': 'text/html' } });

    expect(await refuse(html)).toMatchObject({ status: 502, message: 'Bad Gateway' });
    expect(await refuse(new Response('', { status: 403 }))).toMatchObject({ status: 403, message: 'HTTP 403' });
    expect(await refuse(new Response('Slow down', { status: 429 }))).toMatchObject({ status: 429, message: 'Slow down' });
  });

  it('an API that gives this page no answer has no status, and a network that is down is told apart [spec: requests/browser-not-allowed]', async () => {
    const fail = () => { throw new TypeError('Failed to fetch https://secret'); };
    const kit = connect(read({ paths: { '/people': { get: listOf(person) } } }), [fail, fail]);

    const error = await kit.client.send(kit.resource('/people').operations.list).catch((reason) => reason);

    expect(error.status).toBeUndefined();
    expect(error.message).not.toContain('secret');
    expect(error).toMatchObject({ kind: 'not-allowed-here', about: HOME });

    vi.stubGlobal('navigator', { onLine: false });
    expect(await kit.client.send(kit.resource('/people').operations.list).catch((reason) => reason)).toMatchObject({ kind: 'unreachable', about: HOME });
    vi.unstubAllGlobals();
  });

  it('an answer that departs from the document is reported where records are read', async () => {
    const text = () => new Response('{', { headers: { 'content-type': 'application/json' } });
    const broken = connect(read({ paths: { '/people': { get: listOf(person) }, '/people/{id}': { get: answers(person) } } }), [text, text]);
    const people = broken.resource('/people');
    await expect(broken.client.list(people, { pageSize: 1 })).rejects.toMatchObject({ status: 200, kind: 'unreadable' });
    await expect(broken.client.read(people, people.operations.read!, { path: { id: 1 } })).rejects.toMatchObject({ status: 200, kind: 'unreadable' });
    const kit = connect(read({ paths: { '/people': { get: listOf(person) } } }), [() => json({ people: [] })]);
    await expect(kit.client.list(kit.resource('/people'), { pageSize: 1 })).rejects.toMatchObject({ status: 200, message: 'The document says that the response has a list, and it has none.' });
  });
});

describe('a list that gives no records', () => {
  const open = (answer: Response) => {
    const kit = connect(read({ paths: { '/people': { get: listOf(person) } } }), [() => answer]);
    return kit.client.list(kit.resource('/people'), { pageSize: 10 });
  };

  it('is empty when the API answers without content [spec: requests/list-without-content]', async () => {
    expect(await open(new Response(null, { status: 204 }))).toEqual({ records: [], pageSize: 10, isNumbered: false });
  });

  it.each([['an empty object', () => json({}, { status: 202 })], ['nothing', () => new Response(null, { status: 202 })]])('is still being prepared when the API accepts the request with %s [spec: requests/list-in-preparation]', async (_, answer) => {
    await expect(open(answer())).rejects.toMatchObject({ kind: 'still-preparing', status: 202 });
  });

  it('is shown when the API accepts the request and gives them at once', async () => {
    expect((await open(json([{ id: 1 }], { status: 202 }))).records).toEqual([{ id: 1 }]);
  });
});

describe('long numbers [spec: requests/long-numbers-kept]', () => {
  const answer = '{"id":9223372000001089349,"name":"9223372000001089350","price":1.50,"count":7}';
  const big = '9223372000001089349';
  const record = { ...answers(person), parameters: [{ name: 'id', in: 'path', required: true, schema: {} }] };
  const paths = { '/people': { get: listOf(person) }, '/people/{id}': { get: record, put: { ...record, requestBody: { content: { 'application/json': { schema: person } } } } } };

  it('address the record they came from, and go back as they were', async () => {
    const kit = connect(read({ paths }), [`[${answer}]`, answer].map((text) => () => new Response(text, { headers: { 'content-type': 'application/json' } })));
    const people = kit.resource('/people');
    const [listed] = (await kit.client.list(people, { pageSize: 10 })).records;
    expect(listed).toEqual({ id: big, name: '9223372000001089350', price: 1.5, count: 7 });

    const opened = await kit.client.read(people, people.operations.read!, { path: { id: listed.id } });
    await kit.client.send(people.operations.replace!, { path: { id: opened.id }, body: { ...opened, tags: [big] } });

    expect(kit.sent[1].url).toBe(`${HOME}/people/${big}`);
    expect(kit.sent[2].body).toBe(`{"id":${big},"name":"9223372000001089350","price":1.5,"count":7,"tags":["${big}"]}`);
  });

  it.each(['application/json', 'multipart/form-data'])('are numbers again wherever %s takes one', async (type) => {
    const owner = { type: 'object', properties: { id: { type: 'integer' } } };
    const schema = { type: 'object', properties: { owner: { oneOf: [owner, { type: 'object', properties: { name: { type: 'string' } } }] }, owners: { type: 'array', items: owner } } };
    const kit = connect(read({ paths: { '/people': { get: listOf(person), post: { ...answers(person), requestBody: { content: { [type]: { schema } } } } } } }));

    await kit.client.send(kit.resource('/people').operations.create!, { body: { owner: { id: big }, owners: [{ id: big }] } });

    const { body, parts = body } = kit.sent[0];
    expect(String(parts).split(`{"id":${big}}`)).toHaveLength(3);
  });
});

describe('answers', () => {
  it('a record is taken from where the document puts it', async () => {
    const wrapped = answers({ type: 'object', properties: { data: person } });
    const kit = connect(read({ paths: { '/people': { get: listOf(person) }, '/people/{id}': { get: wrapped } } }), [() => json({ data: { id: 7 } }), () => new Response(null, { status: 204 }), () => new Response('ok', { headers: { 'content-type': 'text/plain' } })]);
    const people = kit.resource('/people');
    const operation = people.operations.read!;

    expect(await kit.client.read(people, operation, { path: { id: 7 } })).toEqual({ id: 7 });
    expect(kit.sent[0].url).toBe(`${HOME}/people/7`);
    expect(await kit.client.read(people, operation, { path: { id: 7 } })).toBeUndefined();
    expect((await kit.client.send(operation, { path: { id: 7 } })).body).toBe('ok');
  });

  it('the page that embeds the admin can supply the transport [spec: requests/supplied-transport]', async () => {
    const document = { openapi: '3.1.0', info: { title: 'People', version: '1' }, servers: [{ url: '/api' }], paths: { '/people': { get: listOf(person) } } };
    const supplied = vi.fn(async (target: string | URL | Request) => json(addressOf(target).endsWith('/openapi.json') ? document : [{ id: 1 }]));

    const { parser, client } = await openApi({ openapiDocUrl: '/openapi.json', fetch: supplied }, { tokenFor: () => undefined });
    const [people] = parser.getTopLevelResources().filter(hasList);
    const page = await client.list(people, { pageSize: 10 });

    expect(page.records).toEqual([{ id: 1 }]);
    expect(supplied.mock.calls.map(([target]) => addressOf(target))).toEqual([`${location.origin}/openapi.json`, `${location.origin}/api/people`]);
  });
});

describe('what is no JSON', () => {
  const file = { type: 'string', format: 'binary' };
  const kitOf = (path: string, content: object | undefined, answer?: () => Response) => connect(read({ paths: { [path]: { get: { responses: { 200: { description: 'OK', ...(content && { content }) } } } } } }), answer && [answer]);

  it.each([
    ['JSON', { 'application/hal+json': { schema: person } }, 'application/hal+json'],
    ['a text', { 'text/plain': {} }, 'text/plain, */*;q=0.5'],
    ['a file', { 'application/pdf': {} }, 'application/pdf, */*;q=0.5'],
    ['anything', { '*/*': {} }, '*/*'],
    ['nothing', undefined, 'application/json, */*;q=0.5'],
  ])('%s is asked for as described [spec: requests/asks-for-what-is-described]', async (_, content, accept) => {
    const { client, api, sent } = kitOf('/thing', content);
    await client.send(api.operations[0]);

    expect(sent[0].headers.accept).toBe(accept);
  });

  it.each([
    ['attachment; filename="a b.txt"', 'text/plain', 'a b.txt'],
    ["attachment; filename=x.txt; filename*=UTF-8''%E4%B9%A6.txt", 'text/plain', '书.txt'],
    ["attachment; filename=x.txt; filename*=UTF-8''%E4%B9.txt", 'text/plain', 'x.txt'],
    ['attachment; filename="../../etc/a\\b"', 'text/plain', '.._.._etc_a_b'],
    ['', 'application/pdf', '7-report.pdf'],
    ['', 'application/octet-stream', '7-report'],
  ])('a file with "%s" and %s is called %s [spec: answers/file-with-its-name]', async (disposition, type, name) => {
    const headers = { 'content-type': type, ...(disposition && { 'content-disposition': disposition }) };
    const { client, api } = kitOf('/people/{id}/report', { [type]: { schema: file } }, () => new Response('x', { headers }));
    const { body } = await client.send(api.operations[0], { path: { id: 7 } });

    expect(body).toBeInstanceOf(File);
    expect((body as File).name).toBe(name);
  });

  it('an answer without a description may be a text [spec: answers/not-described]', async () => {
    const { client, api } = kitOf('/thing', undefined, () => new Response('fine', { headers: { 'content-type': 'application/json' } }));

    expect((await client.send(api.operations[0])).body).toBe('fine');
  });
});

it('the address of a request is told before it is sent, without credentials [spec: actions/shows-its-request]', async () => {
  const parameters = [{ name: 'soon', in: 'query', schema: { type: 'boolean' } }, { name: 'key', in: 'query', schema: { type: 'string' } }];
  const document = { paths: { '/people/{id}/labels/{label}': { put: { parameters, responses: {} } } }, security: [{ key: [] }], components: { securitySchemes: { key: { type: 'apiKey', in: 'query', name: 'key' } } } };
  const { client, connection, api, sent } = connect(read(document));
  connection.enterCredential(HOME, 'key', { value: 'secret' } as never);

  const address = client.addressOf(api.operations[0], { path: { id: 7 }, query: { soon: true } });
  expect(address).toBe(`${HOME}/people/7/labels/{label}?soon=true`);
  expect(client.addressOf(api.operations[0], { path: { id: 7, label: 'a/b' } })).toBe(`${HOME}/people/7/labels/a%2Fb`);
  expect(sent).toEqual([]);
});

it('Stripe is still one resource with its cursor', () => {
  expect(listedAt(readText(stripe), '/v1/customers').pagination).toEqual({ style: 'cursor', parameter: 'starting_after', sizeParameter: 'limit', moreAt: ['has_more'] });
});

it('an address that is shown hides a secret that was given for the connection, and one to open leaves it out [spec: actions/shows-its-request]', () => {
  const query = ['access_token', 'state'].map((name) => ({ name, in: 'query', schema: { type: 'string' } }));
  const { client, connection, api } = connect(read({ paths: { '/people': { get: listOf(person, { parameters: query }) } } }));
  connection.giveParameters(api.operations[0], { access_token: 'hush' });

  expect(client.addressOf(api.operations[0], { query: { state: 'open' } })).toBe(`${HOME}/people?access_token=***&state=open`);
  expect(client.addressOf(api.operations[0], { query: { state: 'open' } }, 'absent')).toBe(`${HOME}/people?state=open`);
});
