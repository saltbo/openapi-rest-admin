import { serializeArrayParam, serializeObjectParam } from 'openapi-fetch';
import qs from 'qs';
import type { ApiOperation, ApiParameter, ApiRequestBody, FieldEncoding } from '../../openapi';

export type Values = Record<string, unknown>;

const isGiven = (value: unknown) => value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0);
const asText = (value: unknown) => (typeof value === 'object' ? JSON.stringify(value) : String(value));

export const isMissing = (value: unknown) => !isGiven(value) || value === '';

export function writePath(operation: ApiOperation, values: Values): string {
  return operation.path.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const parameter = operation.parameters.find((candidate) => candidate.in === 'path' && candidate.name === name);
    return writePathValue(name, values[name], parameter);
  });
}

function writePathValue(name: string, value: unknown, parameter?: ApiParameter): string {
  const encoded = encodeURIComponent(asText(value));
  if (parameter?.style === 'label') return `.${encoded}`;
  if (parameter?.style === 'matrix') return `;${encodeURIComponent(name)}=${encoded}`;
  return encoded;
}

export function writeQuery(operation: ApiOperation, values: Values): string {
  return Object.entries(values)
    .map(([name, value]) => {
      const parameter = operation.parameters.find((candidate) => candidate.in === 'query' && candidate.name === name);
      return writeField(name, parameter?.mediaType ? asText(value) : value, parameter ?? {});
    })
    .filter(Boolean)
    .join('&');
}

export function writeHeader(value: unknown): string {
  return Array.isArray(value) ? value.map(asText).join(',') : asText(value);
}

function writeField(name: string, value: unknown, { style = 'form', explode = style === 'form', allowReserved = false }: Partial<FieldEncoding>): string {
  if (!isGiven(value)) return '';
  if (typeof value === 'object' && style === 'deepObject') return qs.stringify({ [name]: value }, { arrayFormat: 'indices', skipNulls: true });
  const key = encodeURIComponent(name);
  const options = { explode, allowReserved };
  if (Array.isArray(value)) {
    const listStyle = style === 'spaceDelimited' || style === 'pipeDelimited' ? style : 'form';
    return serializeArrayParam(key, value.map(asText), { ...options, style: listStyle });
  }
  if (typeof value === 'object') return serializeObjectParam(key, value as Values, { ...options, style: 'form' });
  return `${key}=${allowReserved ? value : encodeURIComponent(String(value))}`;
}

export function writeBody(described: ApiRequestBody | undefined, value: unknown): { body: BodyInit; contentType?: string } {
  const mediaType = described?.mediaType ?? 'application/json';
  if (/^multipart\/form-data/i.test(mediaType)) return { body: writeMultipart(value as Values) };
  if (/^application\/x-www-form-urlencoded/i.test(mediaType)) {
    return { body: writeForm(value as Values, described!.encoding), contentType: 'application/x-www-form-urlencoded' };
  }
  return { body: JSON.stringify(value), contentType: mediaType.includes('*') ? 'application/json' : mediaType };
}

function writeForm(fields: Values, encoding: Record<string, FieldEncoding>): string {
  return Object.entries(fields)
    .map(([name, value]) => {
      const { style, explode, allowReserved } = encoding[name] ?? {};
      const isStyled = style !== undefined || explode !== undefined || allowReserved !== undefined;
      const isPlainObject = typeof value === 'object' && value !== null && !Array.isArray(value);
      return writeField(name, isPlainObject && !isStyled ? asText(value) : value, { style, explode, allowReserved });
    })
    .filter(Boolean)
    .join('&');
}

function writeMultipart(fields: Values): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (!isGiven(value)) continue;
    for (const item of [value].flat()) {
      if (item instanceof Blob) form.append(name, item);
      else if (typeof item === 'object') form.append(name, new Blob([JSON.stringify(item)], { type: 'application/json' }));
      else form.append(name, String(item));
    }
  }
  return form;
}
