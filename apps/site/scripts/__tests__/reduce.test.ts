import { expect, it } from 'vitest';
import { reduce, withoutSampleSecrets } from '../reduce.ts';

const text = { type: 'string' };
const upstream = {
  openapi: '3.0.3',
  info: { title: 'Shop', version: '1', contact: { name: 'x' } },
  paths: {
    '/orders': {
      get: {
        'x-codeSamples': ['x'],
        responses: {
          200: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' }, examples: { first: { $ref: '#/components/examples/first' }, second: { $ref: '#/components/examples/second' } } } } },
          404: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Problem' } } } },
        },
      },
    },
  },
  components: {
    schemas: { Order: { properties: { xml: text, 'x-ray': text, line: { $ref: '#/components/schemas/Line' } }, xml: { name: 'o' } }, Line: text, Problem: text, Unused: text },
    examples: { other: { value: 1 }, first: { value: [{ $ref: '#/components/examples/other', 'x-ray': 'kept' }] }, second: { value: 2 } },
    securitySchemes: { key: { type: 'http', scheme: 'bearer' } },
  },
};

it('a kept document loses only what the admin does not read', () => {
  expect(reduce(upstream)).toEqual({
    openapi: '3.0.3',
    info: { title: 'Shop', version: '1' },
    paths: {
      '/orders': { get: { responses: { 200: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' }, examples: { first: { $ref: '#/components/examples/first' } } } } } } } },
    },
    components: {
      securitySchemes: { key: { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { properties: { xml: text, 'x-ray': text, line: { $ref: '#/components/schemas/Line' } } }, Line: text },
      examples: { other: { value: 1 }, first: upstream.components.examples.first },
    },
  });
});

it('a kept document holds no sample that looks like a real credential', () => {
  const webhook = 'https://hooks.slack.com/services/';

  expect(withoutSampleSecrets(JSON.stringify([`npm_${'a'.repeat(36)}`, `${webhook}T0/B0/x`, 'npm_config']))).toBe(JSON.stringify(['npm_example', `${webhook}example`, 'npm_config']));
});
