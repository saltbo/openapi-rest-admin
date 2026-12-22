import { readFileSync, writeFileSync } from 'node:fs';

const places: Record<string, RegExp> = {
  'packages/openapi-rest-admin/package.json': /(?<="version": ")[^"]+/g,
  'integrations/go/version.go': /(?<=version = ")[^"]+/g,
  'compose.yaml': /(?<=ghcr\.io\/saltbo\/openapi-rest-admin:)\S+/g,
  'README.md': /(?<=npm\/openapi-rest-admin@|ghcr\.io\/saltbo\/openapi-rest-admin:)[^\s/]+/g,
  'apps/site/src/features/handover/code.ts': /(?<=npm\/openapi-rest-admin@|ghcr\.io\/saltbo\/openapi-rest-admin:)[^'/]+/g,
};

const version = process.argv[2] ?? '';
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`"${version}" is not a version such as 1.2.3.`);

for (const [file, place] of Object.entries(places)) {
  const path = new URL(`../${file}`, import.meta.url);
  const text = readFileSync(path, 'utf8');
  if (text.search(place) < 0) throw new Error(`${file} names no version.`);
  writeFileSync(path, text.replace(place, version));
}
