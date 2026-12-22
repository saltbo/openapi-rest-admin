import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { type Adapter, readApi } from 'openapi-rest-admin';
import { expect, it } from 'vitest';
import { folderOf } from '../presets.ts';

const guide = readFileSync(new URL('../../../../docs/ADAPTERS.md', import.meta.url), 'utf8');
const examples = [...guide.matchAll(/^```(json|yaml)(.*)\n([^]*?)^```$/gm)].map(([, format, api, text]) => ({ format, api: api.trim(), text }));
const documents = new Map(examples.map(({ api }) => [api, JSON.parse(readFileSync(new URL('openapi.json', folderOf(api)), 'utf8'))]));

it.each(examples)('the $format example for $api in the guide opens its API', async ({ format, api, text }) => {
  const document = documents.get(api);
  const isInDocument = format === 'yaml';
  const written = load(text) as object;

  const opened = await readApi('https://site.invalid/openapi.json', {
    adapter: isInDocument ? undefined : (written as Adapter),
    fetch: async () => Response.json(isInDocument ? { ...written, ...document } : document),
  });

  expect(opened.resources).not.toHaveLength(0);
});
