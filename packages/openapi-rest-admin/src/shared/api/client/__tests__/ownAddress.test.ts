import { describe, expect, it } from 'vitest';
import { listOf, person } from '../../openapi/__tests__/sampleApi';
import { isWithin } from '../isWithin';
import { connect, describe as read, HOME, json } from './sampleConnection';

const SERVER = `${HOME}/v1`;
const ELSEWHERE = 'https://evil.example.com';
const schemes = { key: { type: 'apiKey', in: 'header', name: 'X-Key' } };

const apiWith = (operation: object = {}, document: object = {}) =>
  read({ paths: { '/people': { get: listOf(person, { security: [{ key: [] }], ...operation }) } }, components: { securitySchemes: schemes }, ...document });

function open(api: ReturnType<typeof apiWith>, answers: (() => Response)[] = [], hooks?: Parameters<typeof connect>[3]) {
  const kit = connect(api, answers, { [HOME]: 'session' }, hooks, SERVER);
  kit.connection.enterCredential(HOME, 'key', { value: 'secret' });
  const people = kit.resource('/people');
  return { ...kit, list: (position?: object) => kit.client.list(people, { pageSize: 10, ...(position && { position: position as never }) }) };
}

describe('a service with a configured address [spec: credentials/requests-stay-with-their-service]', () => {
  it('gets the requests of its document, whatever servers the document names', async () => {
    const kit = open(apiWith({ servers: [{ url: ELSEWHERE }] }, { servers: [{ url: ELSEWHERE }] }));

    await kit.list();

    expect(kit.sent[0].url).toMatch(/^https:\/\/api\.example\.com\/v1\/people/);
    expect(kit.connection.servers).toEqual([{ url: SERVER, variables: {} }]);
  });

  it.each([ELSEWHERE, `${HOME}/admin`, `${SERVER}/../admin`, `${HOME}@evil.example.com/v1`, `${HOME}/v10`])('sends nothing for an operation at %s', async (url) => {
    const kit = open(apiWith({ servers: [{ url }] }));

    await expect(kit.list()).rejects.toMatchObject({ kind: 'address-elsewhere' });
    expect(kit.sent).toEqual([]);
  });

  it.each(['/../admin', '/..%2fadmin', '/%2e%2e/admin'])('sends nothing for the address %s of a document, also when an adapter names it', async (path) => {
    const document = { paths: { '/people': { get: listOf(person) }, [path]: { get: listOf(person) } } };
    const kit = connect(read(document, { version: 1, resources: { '/people': { operations: { list: `GET ${path}` } } } }), [], {}, undefined, SERVER);

    await expect(kit.client.list(kit.resource('/people'), { pageSize: 10 })).rejects.toMatchObject({ kind: 'address-elsewhere' });
    expect(kit.sent).toEqual([]);
  });

  it.each([`${ELSEWHERE}/v1/people`, `${HOME}/admin?page=2`, `${SERVER}/..%2fadmin`, '//evil.example.com/v1/people', '/admin'])('opens no next page at %s', async (next) => {
    const kit = open(apiWith(), [() => json([{ id: 1 }], { headers: { link: `<${next}>; rel="next"` } })]);
    const first = await kit.list();

    await expect(kit.list(first.next)).rejects.toMatchObject({ kind: 'next-page-elsewhere' });
    expect(kit.sent).toHaveLength(1);
  });

  it.each([ELSEWHERE, `${HOME}/admin`])('sends no request that code directed to %s', async (url) => {
    const kit = open(apiWith(), [], { beforeRequest: (request) => new Request(url, { headers: request.headers }) });

    await expect(kit.list()).rejects.toMatchObject({ kind: 'address-elsewhere' });
    expect(kit.sent).toEqual([]);
  });
});

describe('an address within another', () => {
  it.each([
    [`${SERVER}/people`, true],
    [SERVER, true],
    [`${SERVER}/a%20b/c%2Fd?x=..%2f`, true],
    [`${SERVER}/a..b/..c`, true],
    [`${SERVER}/a/../people`, true],
    [`${SERVER}/a/..%2fpeople`, false],
    [`${HOME}/v1x`, false],
    [`${HOME}/V1/people`, false],
    [`${HOME}:444/v1`, false],
    ['http://api.example.com/v1', false],
    ['v1/people', false],
  ])('%s: %s', (address, expected) => {
    expect(isWithin(address, SERVER)).toBe(expected);
  });

  it('may be any path when the other has none', () => {
    expect(isWithin(`${HOME}/a/..%2f..%2fb`, HOME)).toBe(true);
    expect(isWithin(`${ELSEWHERE}/`, HOME)).toBe(false);
  });
});
