import { mkdirSync, writeFileSync } from 'node:fs';
import { CORE_SCHEMA, load, mergeTag } from 'js-yaml';
import { chosenPresets, folderOf } from './presets.ts';
import { reduce, withoutSampleSecrets } from './reduce.ts';

const CHANGES = 'Reduced for openapi-rest-admin: what its admin does not read is left out, such as the descriptions of errors, and sample credentials are blanked.';

await Promise.all(
  chosenPresets()
    .filter(({ licenseText }) => licenseText !== undefined)
    .map(prepare),
);

async function prepare({ id, source, version, licenseText }: ReturnType<typeof chosenPresets>[number]): Promise<void> {
  const text = await download(source);
  const original = text.trimStart().startsWith('{') ? JSON.parse(text) : load(text, { schema: CORE_SCHEMA.withTags(mergeTag) });
  const folder = folderOf(id);
  mkdirSync(folder, { recursive: true });
  if (version) original.info.version = version;
  const document = withoutSampleSecrets(JSON.stringify({ 'x-origin': { source, changes: CHANGES }, ...reduce(original) }));
  writeFileSync(new URL('openapi.json', folder), document);
  if (licenseText) writeFileSync(new URL('LICENSE.txt', folder), await download(licenseText));
  console.log(`${id}: ${original.info.version}, ${Math.round(document.length / 1024)} KB of ${Math.round(text.length / 1024)} KB`);
}

async function download(address: string): Promise<string> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status} ${response.statusText}`);
  return response.text();
}
