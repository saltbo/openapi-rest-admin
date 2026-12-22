import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = new URL('../dist/', import.meta.url);

copyFileSync(fileURLToPath(import.meta.resolve('openapi-rest-admin/dist/assets/openapi-rest-admin.js')), new URL('openapi-rest-admin.js', dist));
copyFileSync(new URL('index.html', dist), new URL('404.html', dist));
writeFileSync(new URL('version.txt', dist), execFileSync('git', ['rev-parse', 'HEAD']));
