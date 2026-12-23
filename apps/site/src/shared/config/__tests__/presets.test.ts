import { readFileSync } from 'node:fs';
import { type Adapter, type Api, readApi } from 'openapi-rest-admin';
import { beforeAll, describe, expect, it } from 'vitest';
import { simulate } from '~/features/simulation/simulate';
import { adapterOf, documentOf } from '../site';

const read = (path: string) => readFileSync(new URL(`../../../../public${path}`, import.meta.url), 'utf8');
const { presets } = JSON.parse(read('/config.json')) as { presets: { id: string; server: string }[] };

function readAdapter(id: string): Adapter | undefined {
  return id === 'bookstore' ? undefined : JSON.parse(read(adapterOf(id)));
}

describe.each(presets)('$id [spec: presets/opens-on-records]', ({ id, server }) => {
  let api: Api;
  beforeAll(async () => {
    api = await readApi('https://site.example/openapi.json', { adapter: readAdapter(id), fetch: async () => new Response(read(documentOf(id))) });
  });

  it('has an adapter that fits its document', () => {
    expect(api.unusedRules).toEqual([]);
  });

  it('lists records', async () => {
    const url = new URL(server, 'https://site.example').href.replace(/\/$/, '');
    const { listAt, operations, query } = api.resources.find((resource) => resource.operations.list && !resource.operations.list.path.includes('{') && resource.identifier.recognized)!;

    const response = await simulate({ ...api, serverChoices: [{ url }] })(new Request(`${url}${operations.list!.path}?${new URLSearchParams(query.list as Record<string, string>)}`));

    const records = listAt.reduce((inner, field) => inner[field], await response.json());
    expect(records.length).toBeGreaterThan(0);
  });
});

it.each([
  ['kubernetes', /\/certificates\.k8s\.io\/v1beta1\/|^\/logs\/|\/statefulsets/, /certificates\.k8s\.io~1v1beta1|~1logs~1|statefulsets/],
  ['gitea', /\/runner-groups/, /runner-groups/],
])('the adapter of %s also fits a version without some of the addresses [spec: adapters/rule-that-finds-nothing]', async (id, missing, named) => {
  const { paths, ...document } = JSON.parse(read(documentOf(id)));
  const older = { ...document, paths: Object.fromEntries(Object.entries(paths).filter(([path]) => !missing.test(path))) };
  const api = await readApi('https://site.example/openapi.json', { adapter: readAdapter(id), fetch: async () => Response.json(older) });
  const { identifiers } = JSON.parse(readFileSync(new URL(`../../../../matrix/${id}.json`, import.meta.url), 'utf8'));

  expect(api.unusedRules.length).toBeGreaterThan(0);
  expect(api.unusedRules.filter(({ at }) => !named.test(at))).toEqual([]);
  expect(api.resources.map((resource) => resource.id)).toEqual(Object.keys(identifiers).filter((path) => !missing.test(path)));
});
