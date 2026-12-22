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
    { version: 1, resources: { '/a': { hidden: true } } },
    { version: 1, resources: { '/a': { actions: { merge: null, close: { title: 'Close' } } } } },
  ];
  const mistaken: Adapter[] = [
    // @ts-expect-error a style with pages needs its parameter
    { version: 1, defaults: { pagination: { style: 'page' } } },
    // @ts-expect-error an operation rule says something
    { version: 1, resources: { '/a': { operations: { read: {} } } } },
    // @ts-expect-error an action rule says something
    { version: 1, resources: { '/a': { actions: { archive: {} } } } },
    // @ts-expect-error every resource has a list
    { version: 1, resources: { '/a': { operations: { list: null } } } },
  ];
  expect(valid.map((adapter) => accepts(adapter))).toEqual([true, true, true, true, true]);
  expect(mistaken.map((adapter) => accepts(adapter))).toEqual([false, false, false, false]);
});
