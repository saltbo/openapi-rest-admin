import { base, en, Faker } from '@faker-js/faker';
import type { Schema } from 'openapi-rest-admin';
import RandExp from 'randexp';
import { addressOf, emailOf, hostOf, ipv4Of, ipv6Of } from './fictional';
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
const ENTRIES_OF_A_MAP = 3;
const EARLIEST_MOMENT = 100_000_000;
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
  if (schema.type === 'array') return generateArray(schema, subject, example);
  if (schema.type === 'boolean') return faker.datatype.boolean();
  if (schema.type === 'integer' || schema.type === 'number') return generateNumber(schema, subject.name, example);
  if (schema.type === 'string') return generateText(schema, subject, example);
  return example;
}

export function generateMap({ additionalProperties }: Schema): Record<string, unknown> {
  if (!isObject(additionalProperties)) return {};
  const names = Array.from({ length: ENTRIES_OF_A_MAP }, () => faker.word.noun());
  return Object.fromEntries(names.map((name) => [name, generate(additionalProperties as Schema, { name, owner: name, isExample: false })]));
}

function generateObject({ properties = {} }: Schema, { name, isExample }: Subject, example: unknown): unknown {
  const examples = isObject(example) ? example : {};
  const fields = Object.entries(properties).flatMap(([field, schema]) => {
    const value = generate(schema as Schema, { name: field, owner: name, example: examples[field], isExample });
    return value === undefined ? [] : [[field, value] as const];
  });
  return Object.fromEntries(fields);
}

function generateArray({ items, minItems = 0, maxItems = Number.POSITIVE_INFINITY, uniqueItems }: Schema & { items?: unknown }, subject: Subject, example: unknown): unknown {
  const examples = Array.isArray(example) ? example : [];
  if (examples.length > 0 && !isObject(examples[0])) return examples;
  const itemSchema = items as Schema | undefined;
  const count = Math.min(Math.max(examples.length > 0 || itemSchema?.example ? 1 : 2, minItems), maxItems);
  const values: unknown[] = [];
  for (let attempt = 0; itemSchema && attempt < 3 * count && values.length < count; attempt += 1) {
    const value = generate(itemSchema, { ...subject, example: examples[0] });
    const isNeeded = !uniqueItems && values.length < minItems;
    const isEmpty = isObject(value) && Object.keys(value).length === 0;
    const isRepeated = values.some((other) => JSON.stringify(other) === JSON.stringify(value));
    if (value !== undefined && (isNeeded || !(isEmpty || isRepeated))) values.push(value);
  }
  return values;
}

function generateNumber(schema: Schema, name: string, example: unknown): number {
  if (schema.type === 'integer' && (['unix-time', 'unixtime'].includes(schema.format ?? '') || MOMENT.test(name))) {
    const moment = Math.floor(faker.date.between({ from: FROM, to: TO }).getTime() / 1000);
    const { low, high } = rangeOf({ ...schema, maximum: schema.maximum ?? Number.MAX_SAFE_INTEGER }, undefined);
    const isMoment = typeof example !== 'number' || example > EARLIEST_MOMENT;
    if (isMoment && moment > low.value && moment < high.value) return moment;
  }
  const { low, high } = rangeOf(schema, typeof example === 'number' ? example : undefined);
  let step = schema.multipleOf ?? (typeof example === 'number' && schema.type === 'number' ? 10 ** -decimalsOf(example) : 1);
  const fewest = typeof example === 'number' ? 0 : 10;
  while (!schema.multipleOf && schema.type === 'number' && step > 1e-6 && lastStep(high, step) - firstStep(low, step) < fewest) step /= 10;
  const min = firstStep(low, step);
  const steps = faker.number.int({ min, max: Math.max(min, lastStep(high, step)) });
  return Number((steps * step).toFixed(decimalsOf(step)));
}

interface Limit {
  value: number;
  isOpen: boolean;
}

function rangeOf(schema: Schema, example: number | undefined): { low: Limit; high: Limit } {
  const low = limitOf(schema.minimum, schema.exclusiveMinimum, Math.max);
  const high = limitOf(schema.maximum, schema.exclusiveMaximum, Math.min);
  if (example !== undefined) {
    const around = [example * 0.9, example * 1.1].sort((a, b) => a - b);
    return {
      low: low && low.value > around[0] ? low : { value: around[0], isOpen: false },
      high: high && high.value < around[1] ? high : { value: around[1], isOpen: false },
    };
  }
  const start = low ?? { value: high && high.value <= 0 ? high.value - 1000 : 0, isOpen: false };
  return { low: start, high: high ?? { value: start.value + 1000 * (schema.multipleOf ?? 1), isOpen: false } };
}

function limitOf(inclusive: number | undefined, exclusive: unknown, strictest: (...values: number[]) => number): Limit | undefined {
  if (typeof exclusive !== 'number') return inclusive === undefined ? undefined : { value: inclusive, isOpen: exclusive === true };
  if (inclusive === undefined) return { value: exclusive, isOpen: true };
  const value = strictest(inclusive, exclusive);
  return { value, isOpen: value === exclusive };
}

const wholeSteps = (value: number, step: number) => Number((value / step).toPrecision(12));

function firstStep({ value, isOpen }: Limit, step: number): number {
  const steps = wholeSteps(value, step);
  return Math.ceil(steps) + Number(isOpen && Number.isInteger(steps));
}

function lastStep({ value, isOpen }: Limit, step: number): number {
  const steps = wholeSteps(value, step);
  return Math.floor(steps) - Number(isOpen && Number.isInteger(steps));
}

function decimalsOf(value: number): number {
  const [digits, exponent = '0'] = String(value).split('e');
  return Math.min(Math.max((digits.split('.')[1]?.length ?? 0) - Number(exponent), 0), 20);
}

function generateText(schema: Schema, { name, owner }: Subject, example: unknown): string {
  const { pattern, minLength = 0, maxLength = Number.POSITIVE_INFINITY } = schema;
  const format = schema.format ?? (MOMENT.test(name) && example === undefined ? 'date-time' : undefined);
  const text = textFor(faker, name, owner) ?? (typeof example === 'string' ? example : faker.word.noun());
  const sized = text.padEnd(minLength, text || '-').slice(0, maxLength);
  const candidates = [format && textInFormat(format), sized, hostOf(faker), faker.word.noun(), example];
  return candidates.find((candidate): candidate is string => typeof candidate === 'string' && isAllowed(schema, candidate)) ?? (pattern && textLike(schema)) ?? sized;
}

function isAllowed({ pattern, minLength = 0, maxLength = Number.POSITIVE_INFINITY }: Schema, text: string): boolean {
  return text.length >= minLength && text.length <= maxLength && (!pattern || matches(pattern, text));
}

function textLike(schema: Schema): string | undefined {
  try {
    const series = new RandExp(schema.pattern!);
    series.max = 8;
    series.randInt = (min, max) => faker.number.int({ min, max });
    return Array.from({ length: 10 }, () => series.gen()).find((text) => isAllowed(schema, text));
  } catch {
    return undefined;
  }
}

export function generateIdentifier(schema: Schema | undefined, readable: string): string {
  if (schema?.format === 'uuid') return faker.string.uuid();
  const { pattern, minLength = 0, maxLength = Number.POSITIVE_INFINITY } = schema ?? {};
  if (isAllowed(schema ?? {}, readable)) return readable;
  return (pattern && textLike(schema!)) || faker.string.hexadecimal({ length: Math.min(Math.max(minLength, 8), maxLength), casing: 'lower', prefix: '' });
}

function textInFormat(format: string): string | undefined {
  const moment = () => faker.date.between({ from: FROM, to: TO }).toISOString();
  const formats: Record<string, () => string> = {
    'date-time': () => moment().replace(/\.\d+/, ''),
    date: () => moment().slice(0, 10),
    time: () => moment().slice(11, 19),
    email: () => emailOf(faker),
    'idn-email': () => emailOf(faker),
    uuid: () => faker.string.uuid(),
    uri: () => addressOf(faker),
    url: () => addressOf(faker),
    hostname: () => hostOf(faker),
    'idn-hostname': () => hostOf(faker),
    ipv4: () => ipv4Of(faker),
    ipv6: () => ipv6Of(faker),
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
