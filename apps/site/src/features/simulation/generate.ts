import { base, en, Faker } from '@faker-js/faker';
import type { Schema } from 'openapi-rest-admin';
import { isObject } from './places';
import { textFor } from './textFor';

export interface Subject {
  name: string;
  owner: string;
  example?: unknown;
  isExample: boolean;
}

const FROM = '2025-01-01T00:00:00.000Z';
const TO = '2026-01-01T00:00:00.000Z';
const MOMENT = /(^|_)(at|on|date|time|timestamp|created|updated|modified|expires|expiry|start|end)$|[a-z](At|On|Date|Time|Timestamp)$/;

const faker = new Faker({ locale: [en, base] });

export function startSeries(key: string): void {
  faker.seed([...key].map((character) => character.codePointAt(0)!));
}

export function generate(schema: Schema, subject: Subject): unknown {
  const example = subject.example ?? schema.example;
  if (subject.isExample && example !== undefined) return example;
  const values = schema.enum?.filter((value) => value !== null);
  if (values?.length) return faker.helpers.arrayElement(values);
  const [variant] = (schema.type ? undefined : (schema.oneOf ?? schema.anyOf)) ?? [];
  if (variant) return generate(variant as Schema, { ...subject, example });

  if (schema.type === 'object') return generateObject(schema, subject, example);
  if (schema.type === 'array') return generateArray(schema.items as Schema, subject, example);
  if (schema.type === 'boolean') return faker.datatype.boolean();
  if (schema.type === 'integer' || schema.type === 'number') return generateNumber(schema, subject.name, example);
  if (schema.type === 'string') return generateText(schema, subject, example);
  return example;
}

function generateObject({ properties = {} }: Schema, { name, isExample }: Subject, example: unknown): unknown {
  const examples = isObject(example) ? example : {};
  const fields = Object.entries(properties).flatMap(([field, schema]) => {
    const value = generate(schema as Schema, { name: field, owner: name, example: examples[field], isExample });
    return value === undefined ? [] : [[field, value] as const];
  });
  return Object.fromEntries(fields);
}

function generateArray(items: Schema | undefined, subject: Subject, example: unknown): unknown {
  const examples = Array.isArray(example) ? example : [];
  if (examples.length > 0 && !isObject(examples[0])) return examples;
  const values = Array.from({ length: examples.length > 0 || items?.example ? 1 : 2 }, () => items && generate(items, { ...subject, example: examples[0] }));
  return [...new Set(values)].filter((value) => value !== undefined && !(isObject(value) && Object.keys(value).length === 0));
}

function generateNumber(schema: Schema, name: string, example: unknown): number {
  if (schema.type === 'integer' && (schema.format === 'unix-time' || MOMENT.test(name))) {
    return Math.floor(faker.date.between({ from: FROM, to: TO }).getTime() / 1000);
  }
  if (typeof example === 'number') return example;
  const step = schema.multipleOf ?? 1;
  const min = Math.ceil((schema.minimum ?? 0) / step);
  const max = Math.floor((schema.maximum ?? (min + 1000) * step) / step);
  return faker.number.int({ min, max: Math.max(min, max) }) * step;
}

function generateText(schema: Schema, { name, owner }: Subject, example: unknown): string | undefined {
  const { format, pattern, minLength = 0, maxLength = Number.POSITIVE_INFINITY } = schema;
  const formatted = format && textInFormat(format);
  if (formatted) return formatted;
  const text = textFor(faker, name, owner) ?? (typeof example === 'string' ? example : faker.word.noun());
  const sized = text.padEnd(minLength, text || '-').slice(0, maxLength);
  if (!pattern) return sized;
  const candidates = [sized, faker.internet.domainName(), faker.word.noun()];
  return candidates.find((candidate) => matches(pattern, candidate)) ?? textLike(pattern);
}

function textLike(pattern: string): string | undefined {
  const text = faker.helpers.fromRegExp(pattern.replace(/^\^|\$$/g, '').replaceAll('\\d', '[0-9]').replaceAll('\\w', '[a-z0-9]').replaceAll('(?:', '('));
  return matches(pattern, text) ? text : undefined;
}

export function generateIdentifier(schema: Schema | undefined, readable: string): string {
  if (schema?.format === 'uuid') return faker.string.uuid();
  const { pattern, minLength = 0 } = schema ?? {};
  if (readable.length >= minLength && (!pattern || matches(pattern, readable))) return readable;
  return (pattern && textLike(pattern)) || faker.string.hexadecimal({ length: Math.max(minLength, 8), casing: 'lower', prefix: '' });
}

function textInFormat(format: string): string | undefined {
  const moment = () => faker.date.between({ from: FROM, to: TO }).toISOString();
  const formats: Record<string, () => string> = {
    'date-time': () => moment().replace(/\.\d+/, ''),
    date: () => moment().slice(0, 10),
    time: () => moment().slice(11, 19),
    email: () => faker.internet.email().toLowerCase(),
    uuid: () => faker.string.uuid(),
    uri: () => faker.internet.url(),
    url: () => faker.internet.url(),
    hostname: () => faker.internet.domainName(),
    ipv4: () => faker.internet.ipv4(),
    ipv6: () => faker.internet.ipv6(),
    byte: () => btoa(faker.word.noun()),
  };
  return Object.hasOwn(formats, format) ? formats[format]() : undefined;
}

function matches(pattern: string, text: string): boolean {
  try {
    return new RegExp(pattern, 'u').test(text);
  } catch {
    return false;
  }
}
