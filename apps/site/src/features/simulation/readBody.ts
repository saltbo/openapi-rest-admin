import qs from 'qs';
import { type Fields, isObject } from './places';

export async function readBody(request: Request): Promise<Fields> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.startsWith('multipart/form-data')) return readParts(await request.formData());
  const text = await request.text();
  if (contentType.startsWith('application/x-www-form-urlencoded')) return qs.parse(text, { depth: 10, arrayLimit: 1000 });
  const body: unknown = JSON.parse(text);
  return isObject(body) ? body : {};
}

async function readParts(form: FormData): Promise<Fields> {
  const parts: Fields = {};
  for (const name of new Set(form.keys())) {
    const values = await Promise.all(form.getAll(name).map(readPart));
    parts[name] = values.length === 1 ? values[0] : values;
  }
  return parts;
}

async function readPart(part: FormDataEntryValue): Promise<unknown> {
  if (typeof part === 'string') return part;
  return part.type === 'application/json' ? JSON.parse(await part.text()) : part.name;
}
