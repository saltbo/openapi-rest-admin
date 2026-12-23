import Ajv from 'ajv';
import { expect, it } from 'vitest';
import type { Adapter } from '../../../../../adapter.d.ts';
import adapterSchema from '../../../../../adapter.schema.json';

const accepts = new Ajv({ strict: false }).compile(adapterSchema);

it('the types and the schema of an adapter accept the same rules', () => {
  const valid: Adapter[] = [
    { version: 1, defaults: { pagination: { style: 'page', parameter: 'page' } } },
    { version: 1, defaults: { pagination: { style: 'none' } } },
    { version: 1, resources: { '/a': { operations: { list: { query: { x: 1 } }, create: null } } } },
    { version: 1, resources: { '/a': { hidden: 'It repeats another one.' } } },
    { version: 1, leaveOut: { '/watch/*': 'It never ends.' }, resources: { '/a': { title: 'Letters', operations: { list: null } } } },
    { version: 1, resources: { '/a': { actions: { merge: null, close: { title: 'Close' } } } } },
    { version: 1, securitySchemes: { token: { type: 'http', scheme: 'bearer' }, key: { type: 'apiKey', in: 'header', name: 'X-Key' }, old: null } },
    { version: 1, headers: { '/a*': { 'X-Trial': 'a=1' } } },
    { version: 1, defaults: { fields: { columns: ['name', ['meta', 'state']], required: [['meta', 'name']] } } },
  ];
  const mistaken: Adapter[] = [
    // @ts-expect-error a style with pages needs its parameter
    { version: 1, defaults: { pagination: { style: 'page' } } },
    // @ts-expect-error an operation rule says something
    { version: 1, resources: { '/a': { operations: { read: {} } } } },
    // @ts-expect-error an action rule says something
    { version: 1, resources: { '/a': { actions: { archive: {} } } } },
    // @ts-expect-error the value of a header is a text
    { version: 1, headers: { '/a': { 'X-Trial': 1 } } },
    // @ts-expect-error a title is a text
    { version: 1, resources: { '/a': { title: null } } },
    // @ts-expect-error a key has a place
    { version: 1, securitySchemes: { key: { type: 'apiKey', name: 'X-Key' } } },
    // @ts-expect-error a way of HTTP is named
    { version: 1, securitySchemes: { token: { type: 'http' } } },
  ];
  expect(valid.map((adapter) => accepts(adapter))).toEqual(valid.map(() => true));
  expect(mistaken.map((adapter) => accepts(adapter))).toEqual(mistaken.map(() => false));
});
