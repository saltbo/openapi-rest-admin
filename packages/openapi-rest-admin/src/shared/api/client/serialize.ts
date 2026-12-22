import { serializeArrayParam, serializeObjectParam } from 'openapi-fetch';
import qs from 'qs';
import { type ApiOperation, type ApiParameter, type ApiRequestBody, type FieldEncoding, RAW_MEDIA_TYPE, type Schema } from '../openapi';
import { writeJson } from './exactJson';
import { type Part, writeParts } from './multipart';

export type Values = Record<string, unknown>;

const isGiven = (value: unknown) => value !== undefined && value !== null && !(Array.isArray(value) && value.length === 0);
const asText = (value: unknown) => (typeof value === 'object' ? JSON.stringify(value) : String(value));

export const isMissing = (value: unknown) => !isGiven(value) || value === '';

export function writePath(operation: ApiOperation, values: Values): string {
  return operation.path.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const parameter = operation.parameters.find((candidate) => candidate.in === 'path' && candidate.name === name);
    return isMissing(values[name]) ? `{${name}}` : writePathValue(name, values[name], parameter);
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
  if (/^multipart\/form-data/i.test(mediaType)) return writeParts(partsOf(value as Values, described!));
  if (/^application\/x-www-form-urlencoded/i.test(mediaType)) {
    return { body: writeForm(value as Values, described!.encoding), contentType: 'application/x-www-form-urlencoded' };
  }
  if (RAW_MEDIA_TYPE.test(mediaType)) return { body: value as string | Blob, contentType: mediaType };
  return { body: writeJson(value, described?.form), contentType: mediaType.includes('*') ? 'application/json' : mediaType };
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

function partsOf(fields: Values, { form, encoding }: ApiRequestBody): Part[] {
  return Object.entries(fields)
    .filter(([, value]) => isGiven(value))
    .flatMap(([name, value]): Part[] => {
      const isObject = typeof value === 'object' && !Array.isArray(value) && !(value instanceof Blob);
      if (isObject && encoding[name]?.style === 'deepObject') {
        return [...new URLSearchParams(qs.stringify({ [name]: value }, { skipNulls: true }))].map(([inner, text]) => ({ name: inner, content: text }));
      }
      const field = form.properties?.[name] as (Schema & { items?: Schema }) | undefined;
      const described = Array.isArray(value) ? field?.items : field;
      return [value].flat().map((item) => {
        if (typeof item !== 'object' || item === null || item instanceof Blob) return { name, content: item instanceof Blob ? item : String(item) };
        return { name, content: writeJson(item, described), contentType: 'application/json' };
      });
    });
}
