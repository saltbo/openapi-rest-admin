import { describeApi, hasList, type ListedResource, readDocumentObject, readDocumentText, type ApiDescription, type Resource } from '..';

type Raw = Record<string, any>;

export const person = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'integer' }, name: { type: 'string' } },
};

export const answers = (schema: Raw) => ({
  responses: { 200: { description: 'OK', content: { 'application/json': { schema } } } },
});

export const listOf = (items: Raw, extra: Raw = {}) => ({ ...answers({ type: 'array', items }), ...extra });

export const at = (name: string, schema: Raw = { type: 'string' }) => ({ name, in: 'path', required: true, schema });

export const readPaths = (paths: Raw, rest: Raw = {}, adapter?: unknown): ApiDescription =>
  describeApi(readDocumentObject({ openapi: '3.1.0', info: { title: 'Sample', version: '1' }, paths, ...rest }), null, adapter);

export const readText = (text: string): ApiDescription => describeApi(readDocumentText(text), null);

export function resourceAt(api: ApiDescription, id: string): Resource {
  const resource = api.resources.find((candidate) => candidate.id === id);
  if (!resource) throw new Error(`No resource at ${id}; found ${api.resources.map((candidate) => candidate.id).join(', ')}`);
  return resource;
}

export function listedAt(api: ApiDescription, id: string): ListedResource {
  const resource = resourceAt(api, id);
  if (!hasList(resource)) throw new Error(`The resource at ${id} has no list`);
  return resource;
}

export const fieldNames = (resource: Resource) => resource.fields.map((field) => field.name);

export const reasonsOf = (api: ApiDescription) =>
  Object.fromEntries(api.unassigned.map(({ operation, reason }) => [`${operation.method} ${operation.path}`, reason]));
