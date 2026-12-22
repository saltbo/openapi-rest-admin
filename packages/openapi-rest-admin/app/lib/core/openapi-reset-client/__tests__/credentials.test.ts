import { describe, expect, it } from 'vitest';
import { listOf, person } from '../../openapi/__tests__/sampleApi';
import { connect, describe as read, HOME, json, type SentRequest } from './sampleConnection';

const schemes = {
  headerKey: { type: 'apiKey', in: 'header', name: 'X-Api-Key' },
  queryKey: { type: 'apiKey', in: 'query', name: 'api_key' },
  cookieKey: { type: 'apiKey', in: 'cookie', name: 'sid' },
  basic: { type: 'http', scheme: 'Basic' },
  bearer: { type: 'http', scheme: 'bearer' },
  oauth: { type: 'oauth2', flows: {} },
  oidc: { type: 'openIdConnect', openIdConnectUrl: 'https://id.example.com' },
  digest: { type: 'http', scheme: 'digest' },
  certificate: { type: 'mutualTLS' },
};

const apiWith = (security: object[] | undefined, extra: object = {}) =>
  read({ paths: { '/people': { get: listOf(person, { ...(security && { security }), ...extra }) } }, components: { securitySchemes: schemes } });

const sendList = async (kit: ReturnType<typeof connect>): Promise<SentRequest> => {
  await kit.client.send(kit.resource('/people').operations.list);
  return kit.sent.at(-1)!;
};

const secretOf = ({ url, headers }: SentRequest) => ({ query: new URL(url).search, authorization: headers.Authorization, key: headers['X-Api-Key'] });
const nothing = { query: '', authorization: undefined, key: undefined };

describe('where credentials go', () => {
  it.each([
    ['headerKey', { value: 'k 1' }, { ...nothing, key: 'k 1' }],
    ['queryKey', { value: 'k&1' }, { ...nothing, query: '?api_key=k%261' }],
    ['basic', { username: 'ada', password: 'pä:ss' }, { ...nothing, authorization: 'Basic YWRhOnDDpDpzcw==' }],
    ['bearer', { value: 't1' }, { ...nothing, authorization: 'Bearer t1' }],
    ['oauth', { value: 't1' }, { ...nothing, authorization: 'Bearer t1' }],
    ['oidc', { value: 't1' }, { ...nothing, authorization: 'Bearer t1' }],
  ])('%s goes to its declared place [spec: credentials/sent-where-declared]', async (name, credential, expected) => {
    const kit = connect(apiWith([{ [name]: [] }]));

    expect(secretOf(await sendList(kit))).toEqual(nothing);
    kit.connection.enterCredential(HOME, name, credential);
    const request = await sendList(kit);

    expect(secretOf(request)).toEqual(expected);
    expect(request).toMatchObject({ redirect: 'manual', credentials: 'same-origin' });
    kit.connection.forgetCredential(HOME, name);
    expect(secretOf(await sendList(kit))).toEqual(nothing);
  });

  it('a request without credentials follows redirects, and a cookie is left to the browser', async () => {
    expect(await sendList(connect(apiWith([])))).toMatchObject({ redirect: 'follow', credentials: 'same-origin' });
    expect(await sendList(connect(apiWith([{ cookieKey: [] }])))).toMatchObject({ redirect: 'manual', credentials: 'include' });
  });
});

describe('which credentials go', () => {
  const enterAll = (kit: ReturnType<typeof connect>) => {
    kit.connection.enterCredential(HOME, 'headerKey', { value: 'key' });
    kit.connection.enterCredential(HOME, 'queryKey', { value: 'q' });
    kit.connection.enterCredential(HOME, 'bearer', { value: 'token' });
    return kit;
  };

  it.each([
    ['the first way in that is complete', [{ basic: [] }, { digest: [] }, { bearer: [] }, { headerKey: [] }], { ...nothing, authorization: 'Bearer token' }],
    ['all parts of one way in', [{ headerKey: [], queryKey: [] }], { ...nothing, key: 'key', query: '?api_key=q' }],
    ['nothing for a way in with a part missing', [{ headerKey: [], basic: [] }], nothing],
    ['nothing for a scheme the document does not define', [{ unknown: [] }], nothing],
    ['nothing for an open operation', [], nothing],
    ['credentials where they are optional', [{}, { headerKey: [] }], { ...nothing, key: 'key' }],
    ['one that was entered when the operation does not say', undefined, { ...nothing, key: 'key' }],
  ])('%s [spec: credentials/only-what-the-operation-asks-for]', async (_, security, expected) => {
    expect(secretOf(await sendList(enterAll(connect(apiWith(security)))))).toEqual(expected);
  });

  it('a signed-in session answers for tokens, after what was entered', async () => {
    const signedIn = (security?: object[]) => connect(apiWith(security), [], { [HOME]: 'session' });

    expect(secretOf(await sendList(signedIn([{ oidc: [] }]))).authorization).toBe('Bearer session');
    expect(secretOf(await sendList(signedIn([{ bearer: [] }]))).authorization).toBe('Bearer session');
    expect(secretOf(await sendList(enterAll(signedIn([{ oidc: [], headerKey: [] }]))))).toEqual({ ...nothing, authorization: 'Bearer session', key: 'key' });
    expect(secretOf(await sendList(signedIn([{ basic: [] }])))).toEqual(nothing);
    expect(secretOf(await sendList(signedIn([])))).toEqual(nothing);
    expect(secretOf(await sendList(enterAll(signedIn([{ oidc: [] }, { headerKey: [] }]))))).toEqual({ ...nothing, key: 'key' });
  });

  it('a signed-in session is used when the document says nothing about credentials', async () => {
    const api = read({ paths: { '/people': { get: listOf(person) } } });

    expect(secretOf(await sendList(connect(api, [], { [HOME]: 'session' }))).authorization).toBe('Bearer session');
    expect(secretOf(await sendList(connect(api)))).toEqual(nothing);
  });

  it('names the kinds it does not support', () => {
    expect(connect(apiWith([])).connection.securitySchemes).toMatchObject({
      digest: { type: 'unsupported', declared: 'digest' },
      certificate: { type: 'unsupported', declared: 'mutualTLS' },
    });
  });
});

describe('credentials stay with their address [spec: credentials/bound-to-their-api]', () => {
  const elsewhere = 'https://other.example.com';
  const enter = (kit: ReturnType<typeof connect>) => {
    kit.connection.enterCredential(HOME, 'headerKey', { value: 'key' });
    return kit;
  };

  it('when another server is chosen', async () => {
    const api = read({
      servers: [{ url: HOME }, { url: elsewhere }],
      security: [{ headerKey: [] }, { oidc: [] }],
      paths: { '/people': { get: listOf(person) } },
      components: { securitySchemes: schemes },
    });
    const kit = enter(connect(api, [], { [HOME]: 'session' }));

    kit.connection.selectServer({ url: elsewhere, variables: {} });
    const request = await sendList(kit);
    expect(request.url).toBe(`${elsewhere}/people`);
    expect(secretOf(request)).toEqual(nothing);

    kit.connection.selectServer({ url: HOME, variables: {} });
    expect(secretOf(await sendList(kit)).key).toBe('key');
  });

  it('when an operation has a server of its own', async () => {
    const kit = enter(connect(apiWith([{ headerKey: [] }], { servers: [{ url: elsewhere }] })));

    const request = await sendList(kit);

    expect(request.url).toBe(`${elsewhere}/people`);
    expect(secretOf(request)).toEqual(nothing);
    expect(kit.connection.origins).toEqual([HOME, elsewhere]);
  });

  it.each([
    ['link', () => json([{ id: 1 }], { headers: { link: `<${elsewhere}/people?page=2>; rel="next"` } })],
    ['link that hides the address', () => json([{ id: 1 }], { headers: { link: `<${HOME}@other.example.com/people>; rel="next"` } })],
    ['link without a scheme', () => json([{ id: 1 }], { headers: { link: '<//other.example.com/people>; rel="next"' } })],
    ['link in the clear', () => json([{ id: 1 }], { headers: { link: '<http://api.example.com/people>; rel="next"' } })],
  ])('when a response gives a %s', async (_, answer) => {
    const kit = enter(connect(apiWith([{ headerKey: [] }]), [answer]));
    const people = kit.resource('/people');
    const { next } = await kit.client.list(people, { pageSize: 10 });

    await expect(kit.client.list(people, { pageSize: 10, position: next })).rejects.toThrow('not the API\'s own address');
    expect(kit.sent).toHaveLength(1);
  });

  it('when a cursor is an address', async () => {
    const page = { type: 'object', properties: { data: { type: 'array', items: person }, next: { type: 'string' } } };
    const list = { responses: { 200: { description: 'OK', content: { 'application/json': { schema: page } } } }, security: [{ headerKey: [] }] };
    const api = read({
      paths: { '/people': { get: { ...list, parameters: [{ name: 'cursor', in: 'query', schema: {} }] } } },
      components: { securitySchemes: schemes },
    });
    const kit = enter(connect(api, [() => json({ data: [{ id: 1 }], next: `${elsewhere}/people?cursor=2` })]));
    const people = kit.resource('/people');
    const { next } = await kit.client.list(people, { pageSize: 10 });

    await expect(kit.client.list(people, { pageSize: 10, position: next })).rejects.toThrow('not the API\'s own address');
    expect(kit.sent).toHaveLength(1);
  });

  it('and the next page at the same address carries them once', async () => {
    const next = `${HOME}/people?api_key=old&page=2`;
    const kit = connect(apiWith([{ queryKey: [] }]), [() => json([{ id: 1 }], { headers: { link: `<${next}>; rel="next"` } })]);
    kit.connection.enterCredential(HOME, 'queryKey', { value: 'new' });
    const people = kit.resource('/people');
    const first = await kit.client.list(people, { pageSize: 10 });

    await kit.client.list(people, { pageSize: 10, position: first.next });

    expect(kit.sent[1].url).toBe(`${HOME}/people?api_key=new&page=2`);
  });

  it('and a redirect is reported, not followed', async () => {
    const opaque = Object.defineProperty(Response.error(), 'type', { value: 'opaqueredirect' });
    const kit = enter(connect(apiWith([{ headerKey: [] }]), [() => opaque, () => new Response(null, { status: 307 })]));

    await expect(sendList(kit)).rejects.toMatchObject({ status: undefined, message: expect.stringContaining('redirected') });
    await expect(sendList(kit)).rejects.toMatchObject({ status: 307 });
  });

  it('and nothing on the connection shows them', () => {
    const { connection } = enter(connect(apiWith([{ headerKey: [] }])));

    expect(connection.hasCredential(HOME, 'headerKey')).toBe(true);
    expect(connection.hasCredential(elsewhere, 'headerKey')).toBe(false);
    expect(JSON.stringify(connection, (_, value) => (value instanceof Map ? [...value] : value))).not.toContain('"key"');
  });
});
