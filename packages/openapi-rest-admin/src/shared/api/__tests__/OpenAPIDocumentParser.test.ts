import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenAPIDocumentParser } from '../OpenAPIDocumentParser';
import { PathParamResolver } from '../PathParamResolver';
import { readApi } from '../readApi';
import { answers, listOf, person } from '../openapi/__tests__/sampleApi';

const operation = { tags: ['people'], responses: { 204: { description: 'Done' } } };
const sample = {
  openapi: '3.0.3',
  info: { title: 'People', version: '1.0.0', description: 'A sample' },
  servers: [{ url: 'https://api.example.com/' }, { url: 'https://{region}.example.com', variables: { region: { default: 'eu' } } }, { url: '/v1' }],
  paths: {
    '/people': { get: listOf(person, { tags: ['people'] }), post: operation },
    '/people/{id}': { get: answers(person), delete: operation },
    '/people/{id}/pets': { get: listOf(person) },
    '/people/active': { get: listOf(person) },
    '/repos/{owner}/issues': { get: listOf(person) },
    '/login': { post: operation },
  },
};

const respond = (body: string, init?: ResponseInit) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body, init)));
const parse = async (source: string | object = sample) => {
  const parser = new OpenAPIDocumentParser();
  await parser.parseDocument(source);
  return parser;
};

afterEach(() => vi.unstubAllGlobals());

describe('OpenAPIDocumentParser', () => {
  it('reads a document from its address and resolves the servers against it', async () => {
    respond(JSON.stringify(sample));

    const parser = await parse('https://docs.example.com/specs/openapi.json');

    expect(fetch).toHaveBeenCalledWith('https://docs.example.com/specs/openapi.json');
    expect(parser.getDocumentInfo()).toEqual({
      title: 'People',
      version: '1.0.0',
      description: 'A sample',
      openApiVersion: '3.0.3',
      servers: ['https://api.example.com', 'https://eu.example.com', 'https://docs.example.com/v1'],
    });
  });

  it('takes the host of the document when it names no server', async () => {
    respond(JSON.stringify({ ...sample, servers: undefined }));

    expect((await parse('/specs/openapi.json')).getServers()).toEqual([window.location.origin]);
  });

  it('reads a document that is already loaded, and leaves it unchanged', async () => {
    const before = structuredClone(sample);

    expect((await parse({ ...sample, servers: undefined })).getServers()).toEqual([]);
    expect(sample).toEqual(before);
  });

  it('says why a document could not be read', async () => {
    respond('', { status: 404, statusText: 'Not Found' });
    await expect(parse('/openapi.json')).rejects.toThrow('Failed to parse OpenAPI document: Failed to fetch OpenAPI document: Not Found');
    await expect(parse({})).rejects.toThrow('Failed to parse OpenAPI document: Invalid OpenAPI document: missing version field');
    expect(() => new OpenAPIDocumentParser().getResources()).toThrow('Document not parsed. Call parseDocument() first.');
  });

  it('lists on top the resources that open without anything else', async () => {
    const parser = await parse();

    expect(parser.getResources()).toHaveLength(4);
    expect(parser.getTopLevelResources().map((resource) => resource.id)).toEqual(['/people', '/people/active']);
    expect(parser.getResource('/people/{id}/pets')?.name).toBe('pets');
    expect(parser.getResource('/pets')).toBeNull();
  });

  it.each([
    ['/people', '/people', false],
    ['/people/7', '/people', true],
    ['/people/active', '/people/active', false],
    ['/people/7/pets', '/people/{id}/pets', false],
    ['/repos/ada/issues', '/repos/{owner}/issues', false],
  ])('finds the resource shown at %s', async (path, id, showsRecord) => {
    expect((await parse()).locate(path)).toMatchObject({ resource: { id }, showsRecord });
  });

  it('finds nothing at an address of no resource', async () => {
    expect((await parse()).locate('/login')).toBeNull();
    expect((await parse()).locate('/people/7/pets/1')).toBeNull();
  });

  it('counts what it found and what it left out', async () => {
    const parser = await parse();

    expect(parser.getResourceStatistics()).toEqual({
      totalResources: 4,
      totalPaths: 6,
      totalOperations: 8,
      unassignedOperations: 0,
      methodCounts: { GET: 5, POST: 2, DELETE: 1 },
      tagCounts: { people: 4 },
    });
    expect(parser.getUnassignedOperations()).toEqual([]);
    expect(parser.getActionGroups().map(({ actions }) => actions.length)).toEqual([1]);
    expect(parser.getProblems()).toEqual([]);
  });
});

describe('PathParamResolver', () => {
  it('reads the parameters an address gives so far', () => {
    expect(PathParamResolver.extractPathParams('/people/a%20b', '/people/{id}/pets/{petId}')).toEqual({ id: 'a b' });
    expect(PathParamResolver.extractPathParams('/people/7.json', '/people/{id}.json')).toEqual({ id: '7' });
    expect(PathParamResolver.extractPathParams('/people', '/people/{id}')).toEqual({});
  });

  it('writes parameters into an address', () => {
    expect(PathParamResolver.buildPath('/people/{id}/pets/{petId}', { id: 'a/b' })).toBe('/people/a%2Fb/pets/{petId}');
  });
});

describe('readApi', () => {
  it('gives the resources of a document without an interface [spec: resources/read-without-the-interface]', async () => {
    const example = [{ id: 1, name: 'Ada' }];
    const described = { get: listOf(person), post: operation };
    const list = { get: { responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'array', items: person }, examples: { all: { value: example } } } } } } } };
    const files: Record<string, unknown> = {
      'https://docs.example.com/openapi.json': { ...sample, paths: { '/people': { ...described, ...list }, '/pets': { get: listOf(person) } } },
      [`${window.location.origin}/adapter.json`]: { version: 1, resources: { '/pets': { hidden: 'Not needed' } } },
    };
    const supplied = vi.fn(async (address: unknown) => Response.json(files[String(address)]));

    const api = await readApi('https://docs.example.com/openapi.json', { adapter: '/adapter.json', fetch: supplied });

    expect(api.resources.map(({ id }) => id)).toEqual(['/people']);
    expect(api.resources[0].operations.list?.response?.example).toEqual(example);
    expect(api.resources[0].operations.create?.path).toBe('/people');
    expect(supplied).toHaveBeenCalledTimes(2);
  });
});
