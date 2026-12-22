import { CORE_SCHEMA, load, mergeTag } from 'js-yaml';
import type { Preset } from '../src/shared/config/presets.ts';
import { reduce, withoutSampleSecrets } from './reduce.ts';

const CHANGES = 'Reduced for openapi-rest-admin: what its admin does not read is left out, such as the descriptions of errors, and sample credentials are blanked.';
const TIMEOUT = 120_000;

export async function download(address: string): Promise<string> {
  const response = await fetch(address, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`${address} answered with ${response.status}`);
  return response.text();
}

export function keptCopy(text: string, { source, version }: Pick<Preset, 'source' | 'version'>): string {
  const original = text.trimStart().startsWith('{') ? JSON.parse(text) : load(text, { schema: CORE_SCHEMA.withTags(mergeTag) });
  if (version) original.info.version = version;
  return withoutSampleSecrets(JSON.stringify({ 'x-origin': { source, changes: CHANGES }, ...reduce(original) }));
}
