import { describe, expect, it } from 'vitest';
import { SchemaReader } from '../SchemaReader';

const read = (schema: object, root: object = {}) => new SchemaReader(root).read(schema);
const expand = (schema: object, root: object = {}) => new SchemaReader(root).expandRecord(schema as any, 3);

describe('SchemaReader', () => {
  it.each([
    ['one type', { type: ['integer'] }, { type: 'integer' }],
    ['one type or nothing', { type: ['integer', 'null'] }, { type: 'integer', nullable: true }],
    ['several types', { type: ['integer', 'string'] }, { anyOf: [{ type: 'integer' }, { type: 'string' }] }],
    ['an object without a type', { properties: {} }, { type: 'object', properties: {} }],
    ['an array without a type', { items: {} }, { type: 'array', items: {} }],
    ['a constant', { const: 'a' }, { enum: ['a'] }],
    ['examples', { examples: ['a', 'b'] }, { example: 'a' }],
    ['a value or null', { oneOf: [{ type: 'string' }, { const: null }] }, { type: 'string', nullable: true }],
    ['a value or an empty choice', { oneOf: [{ type: 'string' }, { enum: [null] }] }, { type: 'string', nullable: true }],
    ['a choice that may be null', { anyOf: [{ enum: ['a', null] }, { type: 'null' }] }, { enum: ['a', null], nullable: true }],
    ['forms or null', { anyOf: [{ type: 'string' }, { type: 'integer' }, { type: 'null' }] }, { nullable: true, anyOf: [{ type: 'string' }, { type: 'integer' }] }],
    ['only null', { title: 'Nothing', oneOf: [{ type: 'null' }] }, { title: 'Nothing', nullable: true }],
    ['a list in two parts', { allOf: [{ type: 'array', items: { type: 'string' } }, { maxItems: 3 }] }, { type: 'array', maxItems: 3, items: { type: 'string' } }],
    ['parts that may be null', { allOf: [{ type: ['object', 'null'] }, { description: 'A' }] }, { type: 'object', description: 'A', nullable: true }],
    ['parts of which one may be null', { allOf: [{ type: ['object', 'null'] }, { type: 'object' }] }, { type: 'object' }],
  ])('has one form for %s', (_, schema, normal) => {
    expect(read(schema)).toEqual(normal);
  });

  it('shares a property that two parts take from one definition', () => {
    const Id = { type: 'string' };
    expect(read({ allOf: [{ properties: { id: Id } }, { properties: { id: Id } }] })).toEqual({ type: 'object', properties: { id: Id } });
  });

  it('finds definitions under escaped names and through other references', () => {
    const root = { 'a/b~c d': { $ref: '#/list/1' }, list: [{}, { type: 'integer' }] };
    const reader = new SchemaReader(root);

    expect(reader.read({ $ref: '#/a~1b~0c%20d' })).toEqual({ type: 'integer' });
    expect(reader.follow({ $ref: '#/a~1b~0c%20d', summary: 'S' })).toEqual({ type: 'integer', summary: 'S' });
    expect(reader.problems).toEqual([]);
  });

  it('reports references that lead nowhere, once each', () => {
    const reader = new SchemaReader({ a: { $ref: '#/b' }, b: { $ref: '#/a' } });

    expect(reader.follow({ $ref: '#/a' })).toBeUndefined();
    expect(reader.read({ $ref: '#/none/deeper' })).toEqual({});
    expect(reader.read({ $ref: '#/none/deeper' })).toEqual({});
    expect(reader.read({ $dynamicRef: '#item' })).toEqual({});
    expect(reader.problems).toEqual([
      { at: '#/a', message: 'the reference leads back to itself' },
      { at: '#/none/deeper', message: 'the reference points at nothing' },
      { at: '#item', message: 'nothing in the document gives this dynamic reference a definition' },
    ]);
  });

  it('resolves every reference of an expanded record', () => {
    const root = { Name: { type: 'string' } };
    const name = { $ref: '#/Name' };
    const record = {
      properties: {
        either: { oneOf: [name, { type: 'array', items: name }] },
        map: { additionalProperties: { properties: { name } } },
        open: { type: 'object', additionalProperties: true },
        ruled: { type: 'string', not: name, patternProperties: { a: name } },
      },
    };

    expect(expand(record, root)).toEqual({
      type: 'object',
      properties: {
        either: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        map: { additionalProperties: { type: 'object', properties: { name: { type: 'string' } } } },
        open: { type: 'object', additionalProperties: true },
        ruled: { type: 'string' },
      },
    });
  });

  it('keeps the fields that every form has beside those of the forms', () => {
    const forms = [{ required: ['a'] }, { required: ['b'] }];
    const record = { type: 'object', required: ['id'], properties: { id: { type: 'string' }, a: {}, b: {} }, anyOf: forms };

    expect(expand(record)).toEqual({ type: 'object', required: ['id'], properties: { id: { type: 'string' }, a: {}, b: {} } });
  });

  it('leaves a choice between a record and a value as it is', () => {
    const choice = { anyOf: [{ type: 'object', properties: { id: { type: 'string' } } }, { type: 'string' }] };

    expect(expand(choice)).toEqual(choice);
  });
});
