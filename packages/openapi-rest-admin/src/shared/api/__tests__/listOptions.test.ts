import { describe, expect, it } from 'vitest';
import { listOptionsOf } from '../listOptions';
import { listOf, person, readPaths, resourceAt } from '../openapi/__tests__/sampleApi';

const query = (name: string, schema: object = { type: 'string' }) => ({ name, in: 'query', schema });
const optionsOf = (...parameters: object[]) => {
  const { operations, pagination } = resourceAt(readPaths({ '/people': { get: listOf(person, { parameters }) } }), '/people');
  return listOptionsOf(operations.list!, pagination, { key: { type: 'apiKey', in: 'query', parameter: 'api_key' } });
};
const names = (...parameters: object[]) => optionsOf(...parameters).filters.map(({ name }) => name);

describe('the ways to narrow a list [spec: browsing/only-declared-ways-to-narrow]', () => {
  it('are none when the document declares none', () => {
    expect(optionsOf(query('page'), query('per_page'), query('ending_before'), query('api_key'))).toEqual({ search: undefined, sorts: [], filters: [] });
  });

  it('are a search and filters by the parameters of the list', () => {
    const { search, filters } = optionsOf(query('q'), query('status', { type: 'string', enum: ['new'] }), query('page'));
    expect(search?.name).toBe('q');
    expect(filters.map(({ name }) => name)).toEqual(['status']);
  });

  it.each([
    ['signed values', [query('sort', { enum: ['name', '-name'] })], [['name', 'ascending', { sort: 'name' }], ['name', 'descending', { sort: '-name' }]]],
    ['values with a direction', [query('order_by', { enum: ['name:asc', 'name:desc'] })], [['name', 'ascending', { order_by: 'name:asc' }], ['name', 'descending', { order_by: 'name:desc' }]]],
    ['a direction of its own', [query('sort_by', { enum: ['name'] }), query('order', { enum: ['asc', 'desc'] })], [['name', 'ascending', { sort_by: 'name', order: 'asc' }], ['name', 'descending', { sort_by: 'name', order: 'desc' }]]],
    ['values without a direction', [query('sort', { enum: ['newest'] })], [['newest', null, { sort: 'newest' }]]],
  ])('are orders by %s', (_, parameters, expected) => {
    const { sorts, filters } = optionsOf(...parameters);
    expect(sorts.map(({ field, direction, values }) => [field, direction, values])).toEqual(expected);
    expect(filters).toEqual([]);
  });

  it('do not guess an order whose values are not named', () => {
    expect(optionsOf(query('sort')).sorts).toEqual([]);
    expect(names(query('sort'), query('direction', { enum: ['asc', 'desc'] }))).toEqual(['sort', 'direction']);
  });
});
