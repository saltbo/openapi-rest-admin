import { mkdirSync, writeFileSync } from 'node:fs';
import { chosenPresets, folderOf, isOurs } from './presets.ts';
import { download, keptCopy } from './source.ts';

await Promise.all(
  chosenPresets()
    .filter((preset) => !isOurs(preset))
    .map(prepare),
);

async function prepare(preset: ReturnType<typeof chosenPresets>[number]): Promise<void> {
  const { id, source, licenseText } = preset;
  const text = await download(source);
  const folder = folderOf(id);
  mkdirSync(folder, { recursive: true });
  const document = keptCopy(text, preset);
  writeFileSync(new URL('openapi.json', folder), document);
  if (licenseText) writeFileSync(new URL('LICENSE.txt', folder), await download(licenseText));
  console.log(`${id}: ${JSON.parse(document).info.version}, ${Math.round(document.length / 1024)} KB of ${Math.round(text.length / 1024)} KB`);
}
