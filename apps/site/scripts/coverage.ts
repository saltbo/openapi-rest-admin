import { readFileSync, writeFileSync } from 'node:fs';
import { readApi } from 'openapi-rest-admin';
import type { Coverage } from '../src/shared/config/presets.ts';
import { chosenPresets, folderOf, readAdapter } from './presets.ts';

const coverage: Record<string, Coverage> = {};
const reasons: Record<string, string> = {};
for (const { id } of chosenPresets()) {
  const document = readFileSync(new URL('openapi.json', folderOf(id)));
  const adapter = readAdapter(id);
  const api = await readApi('https://site.invalid/openapi.json', { adapter, fetch: async () => new Response(document) });
  coverage[id] = {
    version: api.version,
    resources: api.resources.length,
    operations: api.operations.length,
    covered: api.operations.length - api.unassigned.length,
    isAdapted: adapter !== undefined,
  };
  const counts = Object.entries(Object.groupBy(api.unassigned, ({ reason }) => reason)).map(([reason, left]) => [reason, left!.length] as const);
  reasons[id] = counts.sort(([, a], [, b]) => b - a).map(([reason, count]) => `${reason} ${count}`).join(', ');
}

if (process.argv.length === 2) writeFileSync(new URL('../dist/coverage.json', import.meta.url), JSON.stringify(coverage));
console.table(
  Object.fromEntries(
    Object.entries(coverage).map(([id, { covered, operations, isAdapted, ...rest }]) => [
      id,
      { ...rest, covered: `${covered}/${operations}`, share: `${Math.floor((100 * covered) / operations)}%`, adapter: isAdapted, 'left out': reasons[id] },
    ]),
  ),
);
