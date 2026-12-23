import { describe, expect, it } from 'vitest';
import { answers, listOf, person, readText } from '../../openapi/__tests__/sampleApi';
import stripe from '../../openapi/__tests__/fixtures/stripe.json?raw';
import twilio from '../../openapi/__tests__/fixtures/twilio.json?raw';
import { type PagePosition, pageOfWhole, pageSizesOf } from '..';
import { connect, describe as read, HOME, json } from './sampleConnection';

const people = (count: number, from = 1) => Array.from({ length: count }, (_, index) => ({ id: from + index }));
const query = (names: Record<string, object>) => Object.entries(names).map(([name, schema]) => ({ name, in: 'query', schema }));
const envelope = (properties: object) => ({
  responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: person }, ...properties } } } } } },
});

async function open(list: object, bodies: unknown[], position?: PagePosition, headers: HeadersInit = {}) {
  const kit = connect(read({ paths: { '/people': { get: list } } }), bodies.map((body) => () => json(body, { headers })));
  const resource = kit.resource('/people');
  const page = await kit.client.list(resource, { pageSize: 2, position });
  return { page, url: kit.sent[0].url.replace(`${HOME}/people`, ''), follow: async () => {
    await kit.client.list(resource, { pageSize: 2, position: page.next });
    return kit.sent[1].url.replace(`${HOME}/people`, '');
  } };
}

describe('numbers and offsets', () => {
  const total = { total: { type: 'integer' } };
  it.each([
    ['number', { page: {}, per_page: {} }, '?page=3&per_page=2'],
    ['number from zero', { page: { default: 0 }, size: {} }, '?page=2&size=2'],
    ['number from one', { page: { minimum: 1 }, size: {} }, '?page=3&size=2'],
    ['offset', { offset: {}, limit: {} }, '?offset=4&limit=2'],
    ['size limit', { page: {}, limit: { maximum: 1 } }, '?page=3&limit=1'],
    ['least size', { page: {}, limit: { minimum: 10 } }, '?page=3&limit=10'],
  ])('%s [spec: paging/by-number-and-offset]', async (_, names, expected) => {
    const list = { ...envelope(total), parameters: query(names) };

    const { page, url } = await open(list, [{ data: people(1), total: 100 }], { page: 3 });

    expect(url).toBe(expected);
    expect(page).toMatchObject({ total: 100, isNumbered: true, next: { page: 4 } });
  });

  it('the sizes to choose from stay within those the API takes [spec: paging/sizes-the-api-takes]', () => {
    const sizesWithin = (limit: object) => pageSizesOf(connect(read({ paths: { '/people': { get: listOf(person, { parameters: query({ page: {}, limit }) }) } } })).resource('/people'), [10, 25, 50, 100]);

    expect(sizesWithin({})).toEqual([10, 25, 50, 100]);
    expect(sizesWithin({ minimum: 30, maximum: 60 })).toEqual([30, 50]);
    expect(sizesWithin({ minimum: 1, maximum: 5 })).toEqual([]);
  });

  it('the last page of a known total has no next', async () => {
    const list = { ...envelope(total), parameters: query({ page: {}, size: {} }) };

    expect((await open(list, [{ data: people(2), total: 4 }], { page: 2 })).page.next).toBeUndefined();
    expect((await open(list, [{ data: people(2), total: 5 }], { page: 2 })).page.next).toEqual({ page: 3 });
  });

  it('without a total, a full page may have a next', async () => {
    const list = listOf(person, { parameters: query({ page: {}, size: {} }) });

    expect((await open(list, [people(2)])).page).toEqual({ records: people(2), pageSize: 2, isNumbered: false, next: { page: 2 } });
    expect((await open(list, [people(1)])).page.next).toBeUndefined();
    expect((await open(list, [null])).page).toEqual({ records: [], pageSize: 2, isNumbered: false });
  });

  it('a full page that says it is the last has no next', async () => {
    const list = { ...envelope({ has_more: { type: 'boolean' } }), parameters: query({ page: {}, size: {} }) };

    expect((await open(list, [{ data: people(2), has_more: false }])).page.next).toBeUndefined();
    expect((await open(list, [{ data: people(2), has_more: true }])).page.next).toEqual({ page: 2 });
  });

  it('a list without paging is asked for whole', async () => {
    const { page, url } = await open(listOf(person, { parameters: query({ limit: {} }) }), [people(5)]);

    expect(url).toBe('');
    expect(page).toEqual({ records: people(5), pageSize: 2, isNumbered: false });
  });
});

describe('a list that comes whole [spec: paging/whole-list-in-pages]', () => {
  const whole = { records: people(23), pageSize: 10, isNumbered: false };

  it('is shown in pages', () => {
    expect(pageOfWhole(whole, { page: 1 }, 10)).toEqual({ records: people(10), total: 23, pageSize: 10, isNumbered: true, next: { page: 2 } });
    expect(pageOfWhole(whole, { page: 3 }, 10)).toEqual({ records: people(3, 21), total: 23, pageSize: 10, isNumbered: true });
    expect(pageOfWhole(whole, { page: 1 }, 25)).toBe(whole);
  });

  it('is not one that goes on elsewhere', () => {
    expect(pageOfWhole({ ...whole, next: { url: '/people?after=23' } }, { page: 1 }, 10)).toBeUndefined();
    expect(pageOfWhole({ ...whole, deadEnd: 'next-not-given' }, { page: 1 }, 10)).toBeUndefined();
    expect(pageOfWhole({ ...whole, total: 100 }, { page: 1 }, 10)).toBeUndefined();
  });
});

describe('links', () => {
  const list = listOf(person, { parameters: query({ page: {}, per_page: {} }) });

  it('lead to the next page, as on GitHub [spec: paging/by-link]', async () => {
    const link = `<${HOME}/repositories/7/people?per_page=2&after=Y3%3D&page=2>; rel="next", <${HOME}/people?page=9>; rel="last"`;
    const { page, follow } = await open(list, [people(2)], undefined, { link });

    expect(page.next).toEqual({ url: `${HOME}/repositories/7/people?per_page=2&after=Y3%3D&page=2` });
    expect(await follow()).toBe(`${HOME}/repositories/7/people?per_page=2&after=Y3%3D&page=2`);
  });

  it('end where none is given', async () => {
    expect((await open(list, [people(2)], undefined, { link: `<${HOME}/people?page=1>; rel="prev"` })).page.next).toBeUndefined();
  });
});

describe('cursors', () => {
  it.each([
    ['cursor', { next_cursor: {} }, { next_cursor: 'a/b=' }, '?cursor=a%2Fb%3D&limit=2'],
    ['cursor that looks like a path', { next_cursor: {} }, { next_cursor: '/ab=' }, '?cursor=%2Fab%3D&limit=2'],
    ['nested cursor', { metadata: { type: 'object', properties: { continue: {} } } }, { metadata: { continue: 'c1' } }, '?cursor=c1&limit=2'],
    ['address', { next: {} }, { next: `${HOME}/people?cursor=z` }, '?cursor=z'],
    ['path', { next_page_uri: {} }, { next_page_uri: '/people?PageToken=z' }, '?PageToken=z'],
    ['link object', { _links: { type: 'object', properties: { next: {} } } }, { _links: { next: { href: '?cursor=z' } } }, '?cursor=z'],
  ])('%s [spec: paging/by-cursor]', async (_, declared, given, expected) => {
    const list = { ...envelope(declared), parameters: query({ cursor: {}, limit: {} }) };
    const { url, follow } = await open(list, [{ data: people(2), ...given }, { data: [] }]);

    expect(url).toBe('?limit=2');
    expect(await follow()).toBe(expected);
  });

  it.each([[''], [null], [undefined], [false]])('a cursor of %j ends the list', async (next) => {
    const list = { ...envelope({ next_cursor: {} }), parameters: query({ cursor: {}, limit: {} }) };

    expect((await open(list, [{ data: people(2), next_cursor: next }])).page.next).toBeUndefined();
  });

  it('a numeric identifier continues the list too', async () => {
    const list = { ...envelope({ has_more: { type: 'boolean' } }), parameters: query({ starting_after: {}, limit: {} }) };
    const record = { get: { ...answers(person), parameters: [{ name: 'id', in: 'path', required: true, schema: {} }] } };
    const kit = connect(read({ paths: { '/people': { get: list }, '/people/{id}': record } }), [() => json({ data: people(2, 8), has_more: true }), () => json({ data: [] })]);
    const { next } = await kit.client.list(kit.resource('/people'), { pageSize: 2 });

    await kit.client.list(kit.resource('/people'), { pageSize: 2, position: next });

    expect(kit.sent[1].url).toBe(`${HOME}/people?starting_after=9&limit=2`);
  });

  it('Twilio leads to the address it gives', async () => {
    const kit = connect(readText(twilio), [() => json({ accounts: [{ sid: 'AC1' }], next_page_uri: '/2010-04-01/Accounts.json?Page=1&PageToken=PA1' }), () => json({ accounts: [] })]);
    const accounts = kit.resource('/2010-04-01/Accounts.json');
    const { next } = await kit.client.list(accounts, { pageSize: 1 });

    await kit.client.list(accounts, { pageSize: 1, position: next });

    expect(kit.sent[1].url).toBe('https://api.twilio.com/2010-04-01/Accounts.json?Page=1&PageToken=PA1');
  });

  it('Stripe continues after the last record [spec: paging/after-the-last-record]', async () => {
    const page = (ids: string[], more: boolean) => () => json({ object: 'list', data: ids.map((id) => ({ id })), has_more: more });
    const kit = connect(readText(stripe), [page(['cus_1', 'cus_2'], true), page(['cus_3'], false)]);
    const customers = kit.resource('/v1/customers');

    const first = await kit.client.list(customers, { pageSize: 2 });
    const second = await kit.client.list(customers, { pageSize: 2, position: first.next });

    expect(kit.sent.map(({ url }) => url)).toEqual(['https://api.stripe.com/v1/customers?limit=2', 'https://api.stripe.com/v1/customers?starting_after=cus_2&limit=2']);
    expect(second.next).toBeUndefined();
  });

  const after = { starting_after: {}, limit: {} };
  const total = { total: { type: 'integer' } };
  const openRule = async (list: object, bodies: unknown[], pagination: object | undefined, headers: HeadersInit = {}) => {
    const document = read({ paths: { '/people': { get: list } } }, pagination && { version: 1, defaults: { pagination } });
    const kit = connect(document, bodies.map((body) => () => json(body, { headers })));
    const resource = kit.resource('/people');
    const first = await kit.client.list(resource, { pageSize: 2 });
    return { kit, resource, first };
  };
  const byTotal = { style: 'cursor', parameter: 'starting_after', sizeParameter: 'limit', totalAt: 'total' };

  it('a total alone tells that the list goes on after its last record [spec: paging/after-the-last-record]', async () => {
    const list = { ...envelope(total), parameters: query(after) };
    const { kit, resource, first } = await openRule(list, [{ data: people(2), total: 3 }, { data: people(1, 3), total: 3 }], byTotal);
    const second = await kit.client.list(resource, { pageSize: 2, position: first.next });

    expect(kit.sent[1].url).toBe(`${HOME}/people?starting_after=2&limit=2`);
    expect(second).toEqual({ records: people(1, 3), total: 3, pageSize: 2, isNumbered: false });
    expect((await openRule(list, [{ data: people(2), total: 2 }], byTotal)).first).not.toHaveProperty('next');
  });

  it('a link is followed when an adapter names only the total', async () => {
    const link = `<${HOME}/people?starting_after=x>; rel="next"`;
    const { first } = await openRule({ ...envelope(total), parameters: query(after) }, [{ data: people(2), total: 3 }], byTotal, { link });

    expect(first.next).toEqual({ url: `${HOME}/people?starting_after=x` });
  });

  it('a list that cannot be continued says why [spec: paging/no-way-to-the-next-page]', async () => {
    const more = { ...envelope({ has_more: { type: 'boolean' } }), parameters: query(after) };
    const names = [{ name: 'Ada' }, { name: 'Alan' }];

    const unnamed = (await openRule(more, [{ data: names, has_more: true }], undefined)).first;
    expect(unnamed).toMatchObject({ deadEnd: 'record-not-identified' });
    expect(unnamed).not.toHaveProperty('next');

    const silent = { ...envelope({}), parameters: query(after) };
    expect((await openRule(silent, [{ data: people(2) }], undefined)).first.deadEnd).toBe('next-not-given');
    expect((await openRule(silent, [{ data: people(1) }], undefined)).first).not.toHaveProperty('deadEnd');
    expect((await openRule({ ...envelope(total) }, [{ data: people(2), total: 9 }], undefined)).first.deadEnd).toBe('next-not-given');
    expect((await openRule({ ...envelope(total) }, [{ data: people(2), total: 9 }], { style: 'none' })).first).not.toHaveProperty('deadEnd');
  });
});
