import { type ReadApiOptions, readApi } from 'openapi-rest-admin';
import { vi } from 'vitest';
import { type OnNotApplied, simulate } from '../simulate';

type Raw = Record<string, any>;

vi.stubGlobal('document', { baseURI: 'https://example.com/' });

export const HOME = 'https://api.example.com/v1';

export const book = {
  type: 'object',
  required: ['id', 'title', 'createdAt'],
  properties: {
    id: { type: 'integer', readOnly: true },
    title: { type: 'string', maxLength: 12 },
    author: { type: 'string' },
    status: { type: 'string', enum: ['draft', 'published'] },
    pages: { type: 'integer', minimum: 10, maximum: 900 },
    inPrint: { type: 'boolean' },
    tags: { type: 'array', items: { type: 'string' } },
    createdAt: { type: 'string', format: 'date-time', readOnly: true },
  },
};

const input = { type: 'object', properties: { ...book.properties, id: undefined, createdAt: undefined } };

export const at = (name: string) => ({ name, in: 'path', required: true, schema: { type: 'string' } });

export const query = (name: string, schema: Raw = { type: 'string' }, rest: Raw = {}) => ({ name, in: 'query', schema, ...rest });

export const answers = (schema: Raw, example?: unknown) => ({ responses: { 200: { description: 'OK', content: { 'application/json': { schema, example } } } } });

export const takes = (schema: Raw, mediaType = 'application/json') => ({ requestBody: { content: { [mediaType]: { schema } } } });

export const collection = (path: string, { record = book as Raw, parameters = [] as Raw[], mediaType = 'application/json', list = answers({ type: 'array', items: record }) } = {}) => ({
  [path]: { get: { parameters, ...list }, post: { ...takes(input, mediaType), ...answers(record) } },
  [`${path}/{id}`]: {
    parameters: [at('id')],
    get: answers(record),
    put: { ...takes(input, mediaType), ...answers(record) },
    patch: { ...takes(input, mediaType), ...answers(record) },
    delete: { responses: { 204: { description: 'Gone' } } },
  },
});

export async function open(paths: Raw, { adapter, onNotApplied, ...rest }: Raw & Pick<ReadApiOptions, 'adapter'> & { onNotApplied?: OnNotApplied } = {}) {
  const document = { openapi: '3.1.0', info: { title: 'Books', version: '1' }, servers: [{ url: HOME }], paths, ...rest };
  const api = await readApi('https://example.com/openapi.json', { adapter, fetch: async () => Response.json(document) });
  const send = simulate(api, onNotApplied);
  const call = async (method: string, path: string, body?: unknown) => {
    const contentType = typeof body !== 'string' ? 'application/json' : body.startsWith('--') ? `multipart/form-data; boundary=${body.slice(2, body.indexOf('\r'))}` : 'application/x-www-form-urlencoded';
    const response = await send(
      new Request(path.startsWith('http') ? path : HOME + path, {
        method,
        ...(body !== undefined && {
          body: typeof body === 'string' ? body : JSON.stringify(body),
          headers: { 'content-type': contentType },
        }),
      }),
    );
    const text = await response.text();
    const type = response.headers.get('content-type') ?? '';
    return { status: response.status, type, link: response.headers.get('link'), file: response.headers.get('content-disposition'), body: type.includes('json') ? JSON.parse(text) : text || undefined };
  };
  return { api, call };
}
