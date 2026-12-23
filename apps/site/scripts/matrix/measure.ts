import { type Adapter, type Operation, readApi } from 'openapi-rest-admin';

export interface Measurement {
  version: string;
  isAdapted: boolean;
  identifiers: Record<string, string | null>;
  fields: Record<string, number>;
  covered: Record<string, string>;
  leftOut: Record<string, string>;
  unusedRules?: Record<string, string>;
}

const nameOf = ({ method, path }: Operation) => `${method} ${path}`;

export async function measure(document: string, adapter?: Adapter): Promise<Measurement> {
  const api = await readApi('https://site.invalid/openapi.json', { adapter, fetch: async () => new Response(document) });
  const covered = [
    ...api.resources.flatMap(({ id, operations, actions }) => [
      ...Object.entries(operations).map(([role, operation]) => [nameOf(operation), `${role} of ${id}`]),
      ...actions.map(({ name, operation, onRecord }) => [nameOf(operation), `${name} of ${onRecord ? 'a record in ' : ''}${id}`]),
    ]),
    ...api.groups.flatMap(({ tag, actions }) => actions.map(({ name, operation }) => [nameOf(operation), `${name} of ${tag ? `the tag ${tag}` : 'the API'}`])),
  ];
  return {
    version: api.version,
    isAdapted: adapter !== undefined,
    identifiers: Object.fromEntries(api.resources.map(({ id, identifier }) => [id, identifier.recognized ? identifier.at.join('.') : null])),
    fields: Object.fromEntries(api.resources.map(({ id, schema }) => [id, Object.keys(schema.properties ?? {}).length])),
    covered: Object.fromEntries(covered),
    leftOut: Object.fromEntries(api.unassigned.map(({ operation, reason }) => [nameOf(operation), reason])),
    ...(api.unusedRules.length > 0 && { unusedRules: Object.fromEntries(api.unusedRules.map(({ at, message }) => [at, message])) }),
  };
}
