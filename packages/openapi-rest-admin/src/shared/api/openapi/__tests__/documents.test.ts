import { describe, expect, it } from 'vitest';
import { answers, at, fieldNames, listOf, person, readPaths, readText, resourceAt } from './sampleApi';

const json = JSON.stringify;
const info = { title: 'Books', version: '1.0' };

const swagger2 = {
  swagger: '2.0',
  info,
  host: 'api.example.com',
  basePath: '/v1',
  schemes: ['https'],
  produces: ['application/json'],
  parameters: { bookId: { name: 'bookId', in: 'path', required: true, type: 'integer' } },
  responses: { Book: { description: 'OK', schema: { $ref: '#/definitions/Book' } } },
  paths: {
    '/books': {
      get: { responses: { 200: { description: 'OK', schema: { type: 'array', items: { $ref: '#/definitions/Book' } } } } },
      post: {
        parameters: [{ name: 'book', in: 'body', required: true, schema: { $ref: '#/definitions/Book' } }],
        responses: { 201: { $ref: '#/responses/Book' } },
      },
    },
    '/books/{bookId}': { parameters: [{ $ref: '#/parameters/bookId' }], get: { responses: { 200: { $ref: '#/responses/Book' } } } },
  },
  definitions: {
    Book: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'integer' }, title: { type: 'string', 'x-nullable': true } },
    },
  },
};

const openapi = (version: string, title: object) => ({
  openapi: version,
  info,
  servers: [{ url: 'https://api.example.com/v1' }],
  paths: {
    '/books': {
      get: { responses: { 200: { $ref: '#/components/responses/Books' } } },
      post: { requestBody: { $ref: '#/components/requestBodies/Book' }, responses: { 201: { $ref: '#/components/responses/Book' } } },
    },
    '/books/{bookId}': { parameters: [{ $ref: '#/components/parameters/bookId' }], get: { responses: { 200: { $ref: '#/components/responses/Book' } } } },
  },
  components: {
    parameters: { bookId: at('bookId', { type: 'integer' }) },
    requestBodies: { Book: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Book' } } } } },
    responses: {
      Book: answers({ $ref: '#/components/schemas/Book' }).responses[200],
      Books: listOf({ $ref: '#/components/schemas/Book' }).responses[200],
    },
    schemas: { Book: { type: 'object', required: ['id'], properties: { id: { type: 'integer' }, title } } },
  },
});

const versions = {
  '2.0': swagger2,
  '3.0.3': openapi('3.0.3', { type: 'string', nullable: true }),
  '3.1.0': openapi('3.1.0', { type: ['string', 'null'] }),
  '3.2.0': openapi('3.2.0', { anyOf: [{ type: 'string' }, { type: 'null' }] }),
};

describe('documents', () => {
  it.each(Object.entries(versions))('version %s gives resources with fields [spec: documents/every-version-gives-fields]', (version, document) => {
    const api = readText(json(document));

    expect(api).toMatchObject({ title: 'Books', version: '1.0', specVersion: version, servers: ['https://api.example.com/v1'], problems: [], unassigned: [] });
    expect(api.resources).toHaveLength(1);
    const books = resourceAt(api, '/books');
    expect(books.fields.map(({ name, required, schema }) => [name, schema.type, required])).toEqual([
      ['id', 'integer', true],
      ['title', 'string', false],
    ]);
    expect(books.identifier).toEqual({ recognized: true, at: ['id'], parameter: 'bookId' });
    expect(books.operations.create?.requestBody).toMatchObject({ mediaType: 'application/json', required: true });
    expect(books.operations.read?.parameters).toMatchObject([{ name: 'bookId', in: 'path', schema: { type: 'integer' } }]);
  });

  it.each(Object.entries(versions))('version %s says that a field may be empty [spec: documents/empty-values]', (_, document) => {
    const [id, title] = resourceAt(readText(json(document)), '/books').fields;

    expect(id.schema.nullable).toBeUndefined();
    expect(title.schema).toEqual({ type: 'string', nullable: true });
  });

  it('YAML, with anchors and unquoted versions, reads like JSON [spec: documents/yaml]', () => {
    const yaml = `
openapi: 3.1
info: {title: Books, version: 1.0}
x-timestamps: &timestamps
  createdOn: {type: string, example: 2024-01-01}
paths:
  /books:
    get:
      responses:
        200:
          description: OK
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    <<: *timestamps
                    title: {type: string}
`;
    const book = { type: 'object', properties: { createdOn: { type: 'string', example: '2024-01-01' }, title: { type: 'string' } } };
    const fromJson = readPaths({ '/books': { get: listOf(book) } });

    const fromYaml = readText(yaml);

    expect(fromYaml.specVersion).toBe('3.1');
    expect(resourceAt(fromYaml, '/books').schema).toEqual(resourceAt(fromJson, '/books').schema);
  });

  it('a record described in parts has the fields of every part [spec: documents/shared-definitions]', () => {
    const components = {
      schemas: {
        Base: { type: 'object', required: ['id'], properties: { id: { type: 'integer' }, name: { type: 'string', maxLength: 20 } } },
        Dated: { properties: { createdAt: { type: 'string' } } },
        User: {
          description: 'A user',
          allOf: [{ $ref: '#/components/schemas/Base' }, { $ref: '#/components/schemas/Dated' }],
          required: ['email'],
          properties: { email: { type: 'string' }, name: { minLength: 2 } },
        },
      },
    };
    const users = resourceAt(readPaths({ '/users': { get: listOf({ $ref: '#/components/schemas/User' }) } }, { components }), '/users');

    expect(users.fields.filter((field) => field.required).map((field) => field.name).sort()).toEqual(['email', 'id']);
    expect(users.schema).toMatchObject({
      type: 'object',
      description: 'A user',
      properties: {
        id: { type: 'integer' },
        name: { type: 'string', minLength: 2, maxLength: 20 },
        createdAt: { type: 'string' },
        email: { type: 'string' },
      },
    });
  });

  it('an operation outside the usual methods is read, and a field of another name is not', () => {
    const operation = { responses: { 204: { description: 'Done' } } };
    const api = readPaths({ '/a': { summary: 'A', query: operation, options: operation, trace: operation, additionalOperations: { COPY: operation } }, 'x-b': { get: operation } });

    expect(api.operations.map(({ method, path }) => `${method} ${path}`)).toEqual(['OPTIONS /a', 'TRACE /a', 'QUERY /a', 'COPY /a']);
  });

  it('a form is read as a request body, after JSON', () => {
    const form = { 'application/x-www-form-urlencoded': { schema: { type: 'object' } } };
    const post = (content: object) => ({ post: { requestBody: { content }, responses: {} } });
    const api = readPaths({ '/a': post(form), '/b': post({ ...form, 'application/merge-patch+json': { schema: {} }, 'application/json': { schema: {} } }) });

    expect(api.operations.map(({ requestBody }) => [requestBody?.mediaType, requestBody?.required])).toEqual([
      ['application/x-www-form-urlencoded', false],
      ['application/json', false],
    ]);
  });

  it('a reference keeps what is written beside it', () => {
    const components = { schemas: { Person: person, Code: { type: 'string', description: 'A code' } } };
    const record = { properties: { code: { $ref: '#/components/schemas/Code', description: 'The country code' } } };
    const [code] = resourceAt(readPaths({ '/countries': { get: listOf(record) } }, { components }), '/countries').fields;

    expect(code.schema).toEqual({ type: 'string', description: 'The country code' });
  });

  it('a generic list takes the record that its document binds to it', () => {
    const components = {
      schemas: {
        Person: person,
        Page: { type: 'object', properties: { data: { type: 'array', items: { $dynamicRef: '#item' } } } },
      },
    };
    const page = { $defs: { item: { $dynamicAnchor: 'item', $ref: '#/components/schemas/Person' } }, $ref: '#/components/schemas/Page' };

    const api = readPaths({ '/people': { get: answers(page) } }, { components });

    expect(fieldNames(resourceAt(api, '/people'))).toEqual(['id', 'name']);
  });

  it('a record of several forms has the fields of every form [spec: documents/alternatives]', () => {
    const card = { type: 'object', required: ['id', 'number'], properties: { id: { type: 'string' }, number: { type: 'string' } } };
    const bank = { type: 'object', required: ['id'], properties: { id: { type: 'string' }, number: { type: 'integer' }, iban: { type: 'string' } } };
    const api = readPaths({ '/payment-methods': { get: listOf({ oneOf: [card, bank] }) } });

    const methods = resourceAt(api, '/payment-methods');

    expect(methods.fields.map(({ name, required }) => [name, required])).toEqual([['id', true], ['number', false], ['iban', false]]);
    expect(methods.schema.properties?.number).toEqual({ anyOf: [{ type: 'string' }, { type: 'integer' }] });
  });

  it('a record that contains its own kind can be read [spec: documents/records-that-contain-themselves]', () => {
    const Folder = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        parent: { $ref: '#/components/schemas/Folder' },
        children: { type: 'array', items: { $ref: '#/components/schemas/Folder' } },
      },
    };
    const api = readPaths({ '/folders': { get: listOf({ $ref: '#/components/schemas/Folder' }) } }, { components: { schemas: { Folder } } });

    expect(resourceAt(api, '/folders').schema).toEqual({
      type: 'object',
      properties: { name: { type: 'string' }, parent: { type: 'object' }, children: { type: 'array', items: { type: 'object' } } },
    });
    expect(api.problems).toEqual([]);
  });

  it('a deep record is described three levels down', () => {
    const nest = (levels: number): object => (levels === 0 ? { type: 'string' } : { type: 'object', properties: { inner: nest(levels - 1) } });
    const schema = resourceAt(readPaths({ '/nests': { get: listOf(nest(5)) } }), '/nests').schema as any;

    expect(schema.properties.inner.properties.inner.properties.inner).toEqual({ type: 'object' });
  });

  it('broken parts are reported and the rest is read [spec: documents/broken-part-is-reported]', () => {
    const components = {
      schemas: {
        Person: person,
        Loop: { allOf: [{ $ref: '#/components/schemas/Loop' }] },
        Clash: { title: 'Clash', allOf: [{ type: 'string' }, { type: 'integer' }] },
      },
    };
    const broken = {
      properties: {
        gone: { $ref: '#/components/schemas/Gone' },
        elsewhere: { $ref: 'other.yaml#/Thing' },
        loop: { $ref: '#/components/schemas/Loop' },
        clash: { $ref: '#/components/schemas/Clash' },
      },
    };
    const api = readPaths({ '/broken': { get: listOf(broken) }, '/people': { get: listOf({ $ref: '#/components/schemas/Person' }) } }, { components });

    expect(api.problems).toEqual([
      { at: '#/components/schemas/Gone', message: 'the reference points at nothing' },
      { at: 'other.yaml#/Thing', message: 'references to other files are not supported' },
      { at: '#/components/schemas/Loop', message: 'the definition is composed of itself' },
      { at: 'Clash', message: 'the combined definitions contradict each other on "type"' },
    ]);
    expect(fieldNames(resourceAt(api, '/people'))).toEqual(['id', 'name']);
    expect(fieldNames(resourceAt(api, '/broken'))).toEqual(['gone', 'elsewhere', 'loop', 'clash']);
  });

  it.each([
    ['a page', '<!doctype html><title>Not found</title>', 'must be an object'],
    ['a list', '[1, 2]', 'must be an object'],
    ['cut JSON', '{"openapi": ', 'JSON'],
    ['no version', '{"info": {}}', 'missing version field'],
    ['an old version', '{"swagger": "1.2"}', 'version 1.2 is not supported'],
    ['a version beside a supported one', '{"openapi": "13.10.0"}', 'version 13.10.0 is not supported'],
    ['a version of the title', '{"openapi": "3.1.0", "info": {"title": "A"}, "paths": {}}', 'missing required info fields'],
    ['a list of paths by name', '{"openapi": "3.1.0", "info": {"title": "A", "version": "1"}, "paths": "a"}', 'missing or invalid paths'],
    ['a later version', '{"openapi": "4.0.0"}', 'version 4.0.0 is not supported'],
    ['no title', '{"openapi": "3.1.0", "paths": {}}', 'missing required info fields'],
    ['no paths', '{"openapi": "3.1.0", "info": {"title": "A", "version": "1"}}', 'missing or invalid paths'],
  ])('%s is refused with the reason [spec: documents/not-an-api-document]', (_, text, reason) => {
    expect(() => readText(text)).toThrow(reason);
  });
});
