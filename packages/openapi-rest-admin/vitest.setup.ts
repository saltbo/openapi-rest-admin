import { Blob, File } from 'node:buffer';

const nativeForm = await new Response('', { headers: { 'content-type': 'application/x-www-form-urlencoded' } }).formData();
Object.assign(globalThis, { Blob, File, FormData: nativeForm.constructor });
