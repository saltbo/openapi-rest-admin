import { describe as group, expect, it } from 'vitest';
import { compare, describe } from '../matrix/compare.ts';
import { type Measurement, measure } from '../matrix/measure.ts';

const shop: Measurement = {
  version: '1',
  isAdapted: false,
  identifiers: { '/orders': 'id', '/lines': null },
  fields: { '/orders': 4, '/lines': 2 },
  covered: { 'GET /orders': 'list of /orders', 'DELETE /orders/{id}': 'delete of /orders', 'GET /lines': 'list of /lines' },
  leftOut: { 'GET /status': 'not-a-list' },
};
const without = (values: Record<string, any>, ...names: string[]) => Object.fromEntries(Object.entries(values).filter(([name]) => !names.includes(name)));

it('a measurement holds what the admin finds in a document, and what it leaves out', async () => {
  const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
  const answers = (schema: object) => ({ responses: { 200: { description: 'OK', content: { 'application/json': { schema } } } } });
  const order = { type: 'object', properties: { id: { type: 'integer' }, note: { type: 'string' } } };
  const document = JSON.stringify({
    openapi: '3.0.3',
    info: { title: 'Shop', version: '7' },
    paths: {
      '/orders': { get: answers({ type: 'array', items: order }) },
      '/orders/{id}': { parameters: [id], get: answers(order) },
      '/orders/{id}/cancel': { parameters: [id], post: { responses: {} } },
      '/words': { get: answers({ type: 'string' }) },
      '/changes': { get: { responses: { 200: { description: 'OK', content: { 'text/event-stream': { schema: { type: 'string' } } } } } } },
      '/notes': { get: answers({ type: 'array', items: { type: 'object', properties: { text: { type: 'string' } } } }) },
      '/notes/{key}': { parameters: [{ ...id, name: 'key' }], delete: { responses: {} } },
    },
  });

  expect(await measure(document)).toEqual({
    version: '7',
    isAdapted: false,
    identifiers: { '/orders': 'id', '/words': null, '/notes': null },
    fields: { '/orders': 2, '/words': 0, '/notes': 1 },
    covered: {
      'GET /orders': 'list of /orders',
      'GET /orders/{id}': 'read of /orders',
      'POST /orders/{id}/cancel': 'cancel of a record in /orders',
      'GET /words': 'read of /words',
      'GET /notes': 'list of /notes',
      'DELETE /notes/{key}': 'delete of /notes',
    },
    leftOut: { 'GET /changes': 'endless-answer' },
  });
  expect(await measure(document, { version: 1 })).toMatchObject({ isAdapted: true });
});

group('a comparison', () => {
  it('says nothing about equal measurements', () => {
    expect(describe('shop', shop, structuredClone(shop))).toBe('');
  });

  it.each<[string, Partial<Measurement>, object[]]>([
    [
      'a resource that the document still has',
      { identifiers: { '/lines': null }, covered: { 'GET /lines': 'list of /lines' }, leftOut: { ...shop.leftOut, 'GET /orders': 'not-a-list', 'DELETE /orders/{id}': 'no-list' } },
      [
        { kind: 'lost', text: '/orders is no longer a resource' },
        { kind: 'lost', text: 'GET /orders is no longer covered: not-a-list' },
        { kind: 'lost', text: 'DELETE /orders/{id} is no longer covered: no-list' },
      ],
    ],
    [
      'a resource of which the document has less',
      { identifiers: { '/lines': null }, covered: { 'GET /lines': 'list of /lines' }, leftOut: { ...shop.leftOut, 'GET /orders': 'not-a-list' } },
      [
        { kind: 'lost', text: '/orders is no longer a resource' },
        { kind: 'lost', text: 'GET /orders is no longer covered: not-a-list' },
        { kind: 'less', text: 'DELETE /orders/{id} is no longer in the document' },
      ],
    ],
    [
      'a resource that left the document',
      { identifiers: { '/orders': 'id' }, covered: without(shop.covered, 'GET /lines') },
      [
        { kind: 'less', text: '/lines is no longer in the document' },
        { kind: 'less', text: 'GET /lines is no longer in the document' },
      ],
    ],
    ['an identifier', { identifiers: { '/orders': null, '/lines': null } }, [{ kind: 'lost', text: '/orders no longer has a recognized identifier, which was id' }]],
    ['another identifier', { identifiers: { '/orders': 'number', '/lines': null } }, [{ kind: 'changed', text: '/orders is identified by number, not by id' }]],
    ['a new identifier', { identifiers: { '/orders': 'id', '/lines': 'line' } }, [{ kind: 'more', text: '/lines has a recognized identifier, line' }]],
    ['fewer fields', { fields: { '/orders': 1, '/lines': 2 } }, [{ kind: 'less', text: '/orders has 1 fields, not 4' }]],
    ['more fields', { fields: { '/orders': 5, '/lines': 2 } }, [{ kind: 'more', text: '/orders has 5 fields, not 4' }]],
    [
      'a purpose that nothing serves any more',
      { covered: { ...shop.covered, 'DELETE /orders/{id}': 'cancel of /orders' } },
      [{ kind: 'lost', text: 'DELETE /orders/{id} is cancel of /orders, not delete of /orders' }],
    ],
    [
      'a purpose that another operation serves',
      { covered: { ...shop.covered, 'DELETE /orders/{id}': 'cancel of /orders', 'POST /orders/delete': 'delete of /orders' } },
      [
        { kind: 'changed', text: 'DELETE /orders/{id} is cancel of /orders, not delete of /orders' },
        { kind: 'more', text: 'POST /orders/delete is new: delete of /orders' },
      ],
    ],
    [
      'a further operation',
      { covered: { ...shop.covered, 'POST /orders': 'create of /orders', 'GET /status': 'list of /status' }, leftOut: {}, identifiers: { ...shop.identifiers, '/status': null }, fields: { ...shop.fields, '/status': 1 } },
      [
        { kind: 'more', text: '/status is a new resource' },
        { kind: 'more', text: 'GET /status is covered: list of /status' },
        { kind: 'more', text: 'POST /orders is new: create of /orders' },
      ],
    ],
    [
      'operations that stay out',
      { leftOut: { 'GET /status': 'hidden', 'GET /health': 'not-a-list' } },
      [
        { kind: 'changed', text: 'GET /status is left out for hidden, not for not-a-list' },
        { kind: 'changed', text: 'GET /health is new and left out: not-a-list' },
      ],
    ],
    ['a left out operation that is gone', { leftOut: {} }, [{ kind: 'changed', text: 'GET /status, which was left out, is no longer in the document' }]],
    [
      'the document and its adapter',
      { version: '2', isAdapted: true },
      [
        { kind: 'changed', text: 'the document has version 2, not 1' },
        { kind: 'changed', text: 'it has an adapter now' },
      ],
    ],
  ])('names %s', (_, change, differences) => {
    expect(compare(shop, { ...shop, ...change })).toEqual(differences);
  });

  it('does not call an action by another name a loss', () => {
    const before = { ...shop, covered: { ...shop.covered, 'POST /orders/{id}/send': 'send of /orders' } };
    const after = { ...shop, covered: { ...shop.covered, 'POST /orders/{id}/send': 'mail of /orders' } };

    expect(compare(before, after)).toEqual([{ kind: 'changed', text: 'POST /orders/{id}/send is mail of /orders, not send of /orders' }]);
  });

  it('puts what got worse first, with the counts before and after, and says how much it leaves out', () => {
    const many = Object.fromEntries(Array.from({ length: 26 }, (_, index) => [`GET /${index}`, 'not-a-list']));
    const lines = describe('shop', shop, { ...shop, identifiers: { '/orders': null, '/lines': 'line' }, leftOut: { ...shop.leftOut, ...many } }).split('\n');

    expect(lines.slice(0, 5)).toEqual([
      'shop: resources 2, with an identifier 1, covered operations 3, of 4 -> 30',
      '  Worse:',
      '    /orders no longer has a recognized identifier, which was id',
      '  Better:',
      '    /lines has a recognized identifier, line',
    ]);
    expect(lines.slice(5)).toEqual(['  Different:', ...Object.keys(many).slice(0, 25).map((name) => `    ${name} is new and left out: not-a-list`), '    and 1 more']);
  });
});
