import type { Operation, Schema } from 'openapi-rest-admin';
import qs from 'qs';
import { type Fields, isObject } from './places';

const SEPARATORS: Record<string, string> = { form: ',', spaceDelimited: '%20', pipeDelimited: '|' };

export async function readBody(request: Request, { requestBody }: Operation): Promise<Fields> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.startsWith('multipart/form-data')) return readParts(await request.formData());
  const text = await request.text();
  if (contentType.startsWith('application/x-www-form-urlencoded')) return readForm(text, requestBody);
  const body: unknown = JSON.parse(text);
  return isObject(body) ? body : {};
}

function readForm(text: string, requestBody: Operation['requestBody']): Fields {
  const fields: Fields = qs.parse(text, { depth: 10, arrayLimit: 1000 });
  for (const [name, { style = 'form', explode = style === 'form' }] of Object.entries(requestBody?.encoding ?? {})) {
    const start = `${encodeURIComponent(name)}=`;
    const joined = text.split('&').find((field) => field.startsWith(start));
    const isJoined = !explode && (requestBody?.form.properties?.[name] as Schema | undefined)?.type === 'array';
    if (isJoined && joined) fields[name] = joined.slice(start.length).split(SEPARATORS[style] ?? ',').map(decodeURIComponent);
  }
  return fields;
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
