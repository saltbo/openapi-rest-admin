import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

copyFileSync(fileURLToPath(import.meta.resolve('openapi-rest-admin/dist/assets/openapi-rest-admin.js')), fileURLToPath(new URL('../dist/openapi-rest-admin.js', import.meta.url)));
