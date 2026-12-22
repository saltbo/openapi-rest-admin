import { isSameNoun, joined, nounOf } from './addresses';
import { isPagingField } from './pagination';
import type { SchemaReader } from './SchemaReader';
import type { Schema, SchemaSource } from './types';

const LIST_FIELDS = ['data', 'items', 'list', 'results', 'result', 'records', 'content'];
const REPORT_FIELDS = ['errors', 'warnings', 'messages'];
const RECORD_FIELDS = ['data', 'item', 'result', 'record'];
const REPORTS = [...REPORT_FIELDS, 'success', 'error', 'message', 'status', 'code', 'meta', 'links', 'requestid', 'resultinfo', 'resultset'];
const NOTHING_OF_ITS_OWN = [...REPORTS, 'object', 'pagination', 'paging', 'count', 'errortype', 'infos'];
const VALUE_TYPES = ['string', 'integer', 'number'];
const LIST_ENVELOPES = ['data', 'result', 'response', '_embedded'];

export type ListShape =
  | { found: true; at: string[]; record: SchemaSource }
  | { found: false; reason: 'not-a-list' | 'list-unclear'; message: string };

const NOT_A_LIST: ListShape = { found: false, reason: 'not-a-list', message: 'The response is not a list.' };

export function isPlainValue({ type, enum: choices }: Schema): boolean {
  return type ? VALUE_TYPES.includes(type) : choices !== undefined;
}

export function findList(reader: SchemaReader, source: SchemaSource, name: string, isKnownAsList: boolean): ListShape {
  const response = reader.readRecord(source);
  if (response.type === 'array') return isListItem(reader, response.items) ? { found: true, at: [], record: response.items } : NOT_A_LIST;
  if (isRecordItself(response)) return NOT_A_LIST;

  const arrays = arraysOf(reader, response);
  const direct = namedList(arrays, name);
  if (direct && holdsList(reader, response, direct, arrays[direct])) return { found: true, at: [direct], record: arrays[direct] };

  for (const envelope of LIST_ENVELOPES) {
    const inner = response.properties?.[envelope] && reader.readRecord(response.properties[envelope]);
    if (!inner || isRecordItself(inner)) continue;
    const innerArrays = arraysOf(reader, inner);
    const field = namedList(innerArrays, name);
    if (field && holdsList(reader, inner, field, innerArrays[field])) return { found: true, at: [envelope, field], record: innerArrays[field] };
  }

  const candidates = Object.keys(arrays).filter((field) => !REPORT_FIELDS.includes(field));
  const lists = candidates.filter((field) => reader.readRecord(arrays[field]).properties);
  if (lists.length === 1 && isKnownAsList) return { found: true, at: lists, record: arrays[lists[0]] };
  if (candidates.length === 1 && isPlainValue(reader.readRecord(arrays[candidates[0]])) && holdsList(reader, response, candidates[0], arrays[candidates[0]])) {
    return { found: true, at: candidates, record: arrays[candidates[0]] };
  }
  if (candidates.length > 0) {
    return {
      found: false,
      reason: 'list-unclear',
      message: `The response holds ${candidates.map((field) => `"${field}"`).join(', ')}, and nothing says that it is the list of ${name}.`,
    };
  }
  return NOT_A_LIST;
}

const isListItem = (reader: SchemaReader, item: SchemaSource): boolean => !['array', 'boolean'].includes(reader.readRecord(item).type ?? '');

function holdsList(reader: SchemaReader, holder: Schema, field: string, item: SchemaSource): boolean {
  if (reader.readRecord(item).properties) return true;
  const others = Object.keys(holder.properties!).filter((name) => name !== field);
  return isListItem(reader, item) && others.every((name) => NOTHING_OF_ITS_OWN.includes(joined(name)) || isPagingField(name));
}

export function isListOf(reader: SchemaReader, source: SchemaSource, listed: Schema, name: string): boolean {
  if (reader.readRecord(source).type === 'array') return true;
  const shape = findList(reader, source, name, true);
  return shape.found && reader.readRecord(shape.record) === listed;
}

export function findRecord(reader: SchemaReader, source: SchemaSource, listed: Schema, name: string, identifier?: string): string[] {
  const response = reader.readRecord(source);
  if (response === listed || !response.properties || (identifier && response.properties[identifier])) return [];
  const inside = Object.entries(response.properties).filter(([, property]) => reader.readRecord(property).properties);
  const wrapper =
    inside.find(([, property]) => reader.readRecord(property) === listed) ??
    inside.find(([field]) => joined(field) === nounOf(name).join('')) ??
    inside.find(([field]) => RECORD_FIELDS.includes(field));
  return wrapper ? [wrapper[0]] : [];
}

export function isObject(reader: SchemaReader, source: SchemaSource): boolean {
  const { type, properties, additionalProperties } = reader.readRecord(source);
  return type === 'object' || (!type && Boolean(properties ?? additionalProperties));
}

export function findObject(reader: SchemaReader, source: SchemaSource, name: string, written: string[], identifier?: string): string[] {
  const properties = Object.entries(reader.readRecord(source).properties ?? {});
  if (identifier && properties.some(([field]) => field === identifier)) return [];
  const [wrapper, ...others] = properties.filter(([field]) => !REPORTS.includes(joined(field)));
  if (!wrapper || others.length > 0 || written.includes(wrapper[0]) || !isObject(reader, wrapper[1])) return [];
  const isKnownWrapper = RECORD_FIELDS.includes(wrapper[0]) || isSameNoun(nounOf(wrapper[0]), nounOf(name));
  return isKnownWrapper || properties.length === 1 ? [wrapper[0]] : [];
}

function namedList(arrays: Record<string, SchemaSource>, name: string): string | undefined {
  const fields = Object.keys(arrays);
  const exact = fields.find((field) => joined(field) === joined(name)) ?? LIST_FIELDS.find((field) => arrays[field]);
  if (exact) return exact;
  const related = fields.filter((field) => isSameNoun(nounOf(field), nounOf(name)));
  return related.length === 1 ? related[0] : undefined;
}

function arraysOf(reader: SchemaReader, schema: Schema): Record<string, SchemaSource> {
  return Object.fromEntries(
    Object.entries(schema.properties ?? {}).flatMap(([field, property]) => {
      const value = reader.read(property);
      return value.type === 'array' ? [[field, value.items]] : [];
    }),
  );
}

function isRecordItself(schema: Schema): boolean {
  return Boolean(schema.properties?.id);
}
