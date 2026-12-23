import { describe, expect, it } from 'vitest';
import { answers, listOf, readPaths, readText, resourceAt } from '~/shared/api/openapi/__tests__/sampleApi';
import stripe from '~/shared/api/openapi/__tests__/fixtures/stripe.json?raw';
import { acceptedPart, changedPart, describeForm } from '../formSchema';
import { validator } from '../validator';

const record = { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } };

const createOf = (body: object, adapter?: object, mediaType = 'application/json', rest: object = {}) => {
  const requestBody = { content: { [mediaType]: { schema: { type: 'object', ...body } } } };
  const paths = {
    '/people': { get: listOf(record), post: { responses: { 204: { description: 'Done' } }, requestBody } },
    '/people/{id}': { get: answers(record) },
  };
  const people = resourceAt(readPaths(paths, rest, adapter), '/people');
  return { people, operation: people.operations.create! };
};
const formOf = (properties: object, adapter?: object) => {
  const { people, operation } = createOf({ properties }, adapter);
  return describeForm(operation, people);
};
const namesIn = (properties: object, adapter?: object) => Object.keys(formOf(properties, adapter).schema.properties!);

describe('the form for a new record', () => {
  it('offers the identifier when the API takes one [spec: resources/identifier-given-when-adding]', () => {
    expect(namesIn({ id: { type: 'integer' }, name: {} })).toEqual(['id', 'name']);
    expect(namesIn({ id: { type: 'integer', readOnly: true }, name: {} })).toEqual(['name']);
    expect(namesIn({ name: {} })).toEqual(['name']);
  });

  it('has the fields the operation takes, not those of the record', () => {
    const customers = resourceAt(readText(stripe), '/v1/customers');
    const { schema } = describeForm(customers.operations.create!, customers);

    expect(Object.keys(schema.properties!)).toEqual(expect.arrayContaining(['name', 'phone', 'preferred_locales']));
    expect(schema.properties).not.toHaveProperty('livemode');
  });

  it('leaves out what an adapter hides, and follows its order', () => {
    const adapter = { version: 1, resources: { '/people': { fields: { order: ['name'], hide: ['id'] } } } };
    expect(namesIn({ id: { type: 'integer' }, age: {}, name: {} }, adapter)).toEqual(['name', 'age']);
  });

  it.each([
    ['fields without a place come first', { email: 2, name: 1, age: 3, text: undefined }, ['text', 'name', 'email', 'age']],
    ['fields of the same place keep their order', { id: undefined, title: 1, content: undefined, priority: 2 }, ['id', 'content', 'title', 'priority']],
    ['a place may be negative', { name: 0, email: -1, age: 1, text: undefined }, ['email', 'name', 'text', 'age']],
    ['equal places keep their order', { name: 1, email: 1, age: 2 }, ['name', 'email', 'age']],
    ['no place at all keeps the document order', { name: undefined, email: undefined }, ['name', 'email']],
  ])('follows x-order: %s', (_, places, names) => {
    const properties = Object.entries(places).map(([name, place]) => [name, { type: 'string', ...(place !== undefined && { 'x-order': place }) }]);
    expect(namesIn(Object.fromEntries(properties))).toEqual(names);
  });

  it('lets a field be empty when the document does', () => {
    const { schema } = formOf({ name: { type: ['string', 'null'] }, state: { type: ['string', 'null'], enum: ['new', 'old'] } });
    expect(schema.properties).toMatchObject({ name: { type: ['string', 'null'] }, state: { enum: ['new', 'old', null] } });
  });

  it.each(['3.0.3', '3.1.0'])('lets a choice, a fixed value, and a shared definition be null in %s', (openapi) => {
    const state = { type: 'string', enum: ['new', 'old'] };
    const nullable = (schema: object) => ({ ...schema, nullable: true });
    const kinds = [{ type: 'string' }, { type: 'integer' }];
    const properties = {
      one: nullable({ oneOf: kinds }), any: nullable({ anyOf: kinds }), all: nullable({ allOf: [{ $ref: '#/components/schemas/State' }] }), shared: nullable({ $ref: '#/components/schemas/State' }),
      fixed: { enum: ['new', null] }, only: nullable({ oneOf: [{ type: 'string' }] }), inner: { oneOf: [{ type: 'string', nullable: true }, { type: 'integer' }] },
    };
    const { people, operation } = createOf({ properties }, undefined, undefined, { openapi, components: { schemas: { State: state } } });
    const names = Object.keys(properties);
    const read = Object.fromEntries(names.map((name) => [name, null]));

    expect(acceptedPart(operation, read)).toEqual({ values: read, unfit: [] });
    expect(validator.isValid(describeForm(operation, people).schema, read, {})).toBe(true);
  });

  it('names a choice by its title, its only value, or its type, and counts those that would look alike', () => {
    const { schema } = formOf({
      ttl: { anyOf: [{ type: 'number' }, { type: 'number', enum: [1] }] },
      settings: { anyOf: [{ anyOf: [{ type: 'object', properties: { a: {} } }, { type: 'object', properties: { b: {} } }] }, { type: 'object', properties: { a: {} } }] },
      data: { oneOf: [{ type: 'object', properties: { a: {} }, description: 'An A record' }, { type: 'object', properties: { b: {} }, description: 'A B record' }] },
    });
    const titlesOf = (name: string) => ((schema.properties as any)[name].anyOf ?? (schema.properties as any)[name].oneOf).map(({ title }: { title?: string }) => title);
    expect(titlesOf('ttl')).toEqual(['number', '1']);
    expect(titlesOf('settings')).toEqual([undefined, undefined]);
    expect(titlesOf('data')).toEqual(['An A record', 'A B record']);
  });

  it('offers fixed values that the document declares one by one as one choice', () => {
    const { schema } = formOf({ type: { anyOf: [{ type: 'string', enum: ['A'] }, { oneOf: [{ type: 'string', enum: ['MX'] }, { type: 'string', enum: ['A'] }] }] }, kind: { enum: ['x'] } });
    expect(schema.properties).toMatchObject({ type: { type: 'string', enum: ['A', 'MX'] }, kind: { type: 'string' } });
    expect(schema.properties!.type).not.toHaveProperty('anyOf');
  });

  it('does not name the fields of a choice that has none', () => {
    const { schema } = formOf({ source: { anyOf: [{ type: 'object', properties: {} }, { type: 'object', properties: { id: { type: 'string', readOnly: true } } }] } });
    for (const variant of (schema.properties as any).source.anyOf) expect(variant).not.toHaveProperty('properties');
  });

  it('gives a field without a description a place for JSON', () => {
    const { uiSchema } = formOf({ metadata: { type: 'object' }, anything: {}, name: { type: 'string' } });
    expect(uiSchema).toMatchObject({ metadata: { 'ui:field': 'JsonField' }, anything: { 'ui:field': 'JsonField' }, name: {} });
  });
});

describe('what an edited record sends', () => {
  const properties = {
    id: { type: 'integer', readOnly: true },
    name: { type: 'string' },
    note: { type: ['string', 'null'] },
    home: { type: 'object', properties: { city: { type: 'string' }, code: { type: 'string', readOnly: true } } },
  };

  it('starts from the fields the operation accepts', () => {
    const { operation } = createOf({ properties });
    const read = { id: 7, name: null, note: null, home: { city: 'London', code: 'x' }, created: 'today' };
    expect(acceptedPart(operation, read).values).toEqual({ note: null, home: { city: 'London' } });
  });

  it('leaves out what a record holds as null and the form does not take [spec: editing/nothing-where-a-value-belongs]', () => {
    const address = { type: 'object', properties: { city: { type: 'string' }, line2: { type: 'string' }, note: { type: ['string', 'null'] } } };
    const { operation } = createOf({
      properties: {
        address: { anyOf: [address, { type: 'string', enum: [''] }] },
        lines: { type: 'array', items: address },
        labels: { type: 'object', additionalProperties: { type: 'string' } },
        custom: { type: 'object', properties: { rows: { oneOf: [{ type: 'array', items: address }, address] } } },
      },
    });
    const read = { city: 'London', line2: null, note: null };
    const kept = { city: 'London', note: null };
    expect(acceptedPart(operation, { address: read, lines: [read], labels: { a: 'x', b: null }, custom: { rows: [read] } }).values).toEqual({
      address: kept,
      lines: [kept],
      labels: { a: 'x' },
      custom: { rows: [kept] },
    });
  });

  it('names the values whose form the operation does not take [spec: editing/values-in-another-form]', () => {
    const names = { type: 'array', items: { type: 'string' } };
    const { operation } = createOf({
      properties: { locked: { type: 'boolean' }, limits: { type: 'object', properties: { people: names, teams: names } }, owner: { anyOf: [{ type: 'string' }, names] } },
    });
    const read = { locked: { url: 'x', enabled: true }, limits: { people: [{ id: 1 }, { id: 2 }], teams: ['a'] }, owner: { id: 1 } };
    expect(acceptedPart(operation, read)).toEqual({ values: { locked: true, limits: { teams: ['a'] } }, unfit: ['limits.people', 'owner'] });
  });

  it('names only what changed, and clears what was emptied', () => {
    const before = { name: 'Ada', note: 'x', home: { city: 'London' } };
    const after = { name: 'Ada', home: { city: 'Paris' } };
    expect(changedPart(createOf({ properties }).operation, before, after)).toEqual({ note: null, home: { city: 'Paris' } });

    const asForm = createOf({ properties }, undefined, 'application/x-www-form-urlencoded').operation;
    expect(changedPart(asForm, before, after)).toMatchObject({ note: '' });
  });
});
