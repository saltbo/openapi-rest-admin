import { type Resource, type Schema, valueAt } from '~/shared/api';

export interface GivenValue {
  name: string;
  text: string;
}

export interface Creation {
  sent: unknown;
  answer: unknown;
  readAgain?: { answer: unknown };
}

const TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

export function valuesGivenOnce(resource: Resource, { sent, answer, readAgain }: Creation): GivenValue[] {
  const recordAt = placeOfRecord(resource, answer);
  const shownLater = readAgain && textOfRecord(resource, readAgain.answer);
  return textsIn(answer)
    .filter(({ at, text }) => {
      const isInRecord = recordAt.every((name, index) => at[index] === name);
      const field = at.slice(recordAt.length);
      if (TIME.test(text) || (isInRecord && textOf(valueAt(sent, field)) === text)) return false;
      if (!isInRecord) return !textOf(valueAt(readAgain?.answer, at));
      return shownLater ? shownLater(field) !== text : !isDescribed(resource.schema, field);
    })
    .map(({ at, text }) => ({ name: at.join('.'), text }));
}

function textOfRecord(resource: Resource, answer: unknown) {
  const recordAt = placeOfRecord(resource, answer);
  return (field: string[]) => textOf(valueAt(answer, [...recordAt, ...field]));
}

function placeOfRecord({ recordAt, listAt }: Resource, answer: unknown): string[] {
  return [recordAt ?? [], listAt].find((at) => at.length > 0 && isObject(valueAt(answer, at))) ?? [];
}

export function textsIn(value: unknown, at: string[] = []): { at: string[]; text: string }[] {
  const text = textOf(value);
  if (text) return [{ at, text }];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([name, inner]) => textsIn(inner, [...at, name]));
}

function textOf(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string') ? value.join('\n') : undefined;
}

function isDescribed(schema: Schema, [name, ...rest]: string[]): boolean {
  const isList = schema.type === 'array';
  if (name === undefined || (!isList && !schema.properties)) return true;
  const inner = (isList ? schema.items : schema.properties?.[name]) as Schema | undefined;
  return inner !== undefined && isDescribed(inner, rest);
}

const isObject = (value: unknown) => typeof value === 'object' && value !== null && !Array.isArray(value);
