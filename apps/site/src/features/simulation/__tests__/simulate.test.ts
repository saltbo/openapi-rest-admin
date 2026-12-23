import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { simulatedFetch } from '..';
import { answers, at, book, collection, HOME, open, query, takes } from './sampleApi';

const titles = (records: { title: string }[]) => records.map(({ title }) => title);

describe('the first records', () => {
  it('are the examples the document gives [spec: simulation/examples-first]', async () => {
    const examples = [
      { id: 7, title: 'Dune' },
      { id: 9, title: 'Emma' },
    ];
    const { call } = await open(collection('/books', { list: answers({ type: 'array', items: book }, examples) }));

    const { body } = await call('GET', '/books');
    expect(body).toHaveLength(24);
    expect(body.slice(0, 2)).toEqual(examples);
    expect((await call('GET', '/books/9')).body).toEqual(examples[1]);
  });

  it('follow the example of one record or of its fields [spec: simulation/examples-first]', async () => {
    const example = { id: 41, title: 'Dune', pages: 612 };
    const described = { ...book, properties: { ...book.properties, author: { type: 'string', example: 'Frank Herbert' } } };
    const ofRecord = await open(collection('/books', { record: { ...book, example } }));
    const ofField = await open(collection('/books', { record: described }));

    expect((await ofRecord.call('GET', '/books')).body[0]).toEqual(example);
    expect((await ofField.call('GET', '/books')).body[0].author).toBe('Frank Herbert');
  });

  it('fit their description when there is no example [spec: simulation/records-fit-the-document]', async () => {
    const record = {
      ...book,
      properties: { ...book.properties, code: { type: 'string', pattern: '^[A-Z]{3}-\\d{2}$' }, link: { type: 'string', format: 'uri' }, reference: { type: 'string', format: 'uuid' } },
    };
    const { call } = await open(collection('/books', { record }));

    const { body } = await call('GET', '/books');
    expect(new Set(body.map(({ id }: { id: number }) => id)).size).toBe(24);
    for (const { id, title, author, status, pages, inPrint, tags, createdAt, code, link, reference } of body) {
      expect(Number.isInteger(id)).toBe(true);
      expect(title.length).toBeGreaterThan(0);
      expect(title.length).toBeLessThanOrEqual(12);
      expect(author).toEqual(expect.any(String));
      expect(['draft', 'published']).toContain(status);
      expect(pages).toBeGreaterThanOrEqual(10);
      expect(pages).toBeLessThanOrEqual(900);
      expect(inPrint).toEqual(expect.any(Boolean));
      expect(tags.every((tag: unknown) => typeof tag === 'string')).toBe(true);
      expect(createdAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
      expect(code).toMatch(/^[A-Z]{3}-\d{2}$/);
      expect(URL.canParse(link)).toBe(true);
      expect(reference).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it.each<[string, { type: string; pattern?: string; minLength?: number; maxLength?: number; example?: string; enum?: string[] }, number]>([
    ['a constant example', { type: 'string', example: 'bk_1' }, 24],
    ['a pattern', { type: 'string', pattern: '^bk_[0-9a-f]{8}$' }, 24],
    ['a length', { type: 'string', minLength: 32 }, 24],
    ['a greatest length', { type: 'string', maxLength: 6 }, 24],
    ['a closed set of values', { type: 'string', enum: ['first', 'second'] }, 2],
  ])('have identifiers of their own under %s [spec: simulation/records-fit-the-document]', async (_, id, count) => {
    const { call } = await open(collection('/books', { record: { ...book, properties: { ...book.properties, id } } }));

    const { body } = await call('GET', '/books');
    expect(new Set(body.map((record: { id: string }) => record.id)).size).toBe(count);
    for (const record of body) {
      if (id.pattern) expect(record.id).toMatch(new RegExp(id.pattern));
      expect(record.id.length).toBeGreaterThanOrEqual(id.minLength ?? 1);
      expect(record.id.length).toBeLessThanOrEqual(id.maxLength ?? 100);
    }
  });

  it.each<[string, object, (value: any) => boolean]>([
    ['a narrow range', { type: 'number', minimum: 0.5, maximum: 0.9 }, (value) => value >= 0.5 && value <= 0.9],
    ['an open range', { type: 'integer', exclusiveMinimum: 0, maximum: 1 }, (value) => value === 1],
    ['a range below zero', { type: 'integer', maximum: -5 }, (value) => value <= -5],
    ['a range of one', { type: 'number', minimum: 0, maximum: 1 }, (value) => value >= 0 && value <= 1],
    ['an open repeat', { type: 'string', pattern: '^CVE-\\d{4}-\\d{4,}$' }, (value) => /^CVE-\d{4}-\d{4,}$/.test(value)],
    ['a choice in a pattern', { type: 'string', pattern: '^(SM|MM)[0-9a-f]{8}$' }, (value) => /^(SM|MM)[0-9a-f]{8}$/.test(value)],
    ['a fractional step', { type: 'number', multipleOf: 0.01, maximum: 1 }, (value) => value <= 1 && String(value).length <= 4],
    ['a least number of items', { type: 'array', minItems: 3, items: { type: 'string' } }, (value) => value.length === 3],
    ['a greatest number of items', { type: 'array', maxItems: 1, items: { type: 'string' } }, (value) => value.length === 1],
    ['items that differ', { type: 'array', minItems: 2, uniqueItems: true, items: { type: 'boolean' } }, (value) => new Set(value).size === value.length],
    ['a short email', { type: 'string', format: 'email', maxLength: 5 }, (value) => value.length > 0 && value.length <= 5],
    ['a format with a pattern', { type: 'string', format: 'hostname', pattern: '^[a-z]+\\.example\\.com$' }, (value) => /^[a-z]+\.example\.com$/.test(value)],
  ])('stay within %s [spec: simulation/records-fit-the-document]', async (_, field, isWithin) => {
    const { call } = await open(collection('/books', { record: { ...book, properties: { ...book.properties, field } } }));

    const { body } = await call('GET', '/books');
    expect(body.map((record: { field: unknown }) => record.field).filter((value: unknown) => !isWithin(value))).toEqual([]);
  });

  it('have nothing in some of the fields that may be null [spec: simulation/fields-that-may-be-null]', async () => {
    const milestone = { nullable: true, oneOf: [{ type: 'string' }, { type: 'integer' }] };
    const record = { ...book, properties: { ...book.properties, subtitle: { type: 'string', nullable: true }, milestone } };
    const { call } = await open(collection('/books', { record }));

    const { body } = await call('GET', '/books');
    for (const field of ['subtitle', 'milestone']) expect(new Set(body.map((one: Record<string, unknown>) => one[field] === null))).toEqual(new Set([true, false]));
    expect(body.every(({ id, title }: Record<string, unknown>) => id !== null && title !== null)).toBe(true);
    const { body: changed } = await call('PATCH', `/books/${body[1].id}`, { title: 'Emma' });
    expect(changed).toEqual({ ...body[1], title: 'Emma' });
  });

  it('take a name for a moment only where a moment is allowed [spec: simulation/records-fit-the-document]', async () => {
    const properties = { ...book.properties, start: { type: 'integer', minimum: 0, maximum: 23 }, expires_at: { type: 'integer' }, updated_at: { type: 'string' }, ratio: { type: 'number', minimum: 0, maximum: 1 } };
    const { call } = await open(collection('/books', { record: { ...book, properties } }));

    const { body } = await call('GET', '/books');
    for (const { start, expires_at, updated_at } of body) {
      expect(start).toBeLessThanOrEqual(23);
      expect(expires_at).toBeGreaterThan(1_700_000_000);
      expect(updated_at).toMatch(/^\d{4}-\d\d-\d\dT/);
    }
    expect(new Set(body.map(({ ratio }: { ratio: number }) => ratio)).size).toBeGreaterThan(2);
  });

  it('differ from the example they follow [spec: simulation/examples-first]', async () => {
    const examples = [{ id: 7, title: 'Dune', author: 'Frank Herbert', pages: 612 }];
    const { call } = await open(collection('/books', { list: answers({ type: 'array', items: book }, examples) }));

    const { body } = await call('GET', '/books');
    expect(new Set(body.map(({ author }: { author: string }) => author)).size).toBeGreaterThan(12);
    expect(new Set(body.map(({ pages }: { pages: number }) => pages)).size).toBeGreaterThan(12);
  });

  it('come back after a reload [spec: simulation/reload-starts-over]', async () => {
    const paths = collection('/books');
    const { call } = await open(paths);
    const first = (await call('GET', '/books')).body;
    await call('POST', '/books', { title: 'New' });
    await call('PATCH', '/books/2', { title: 'Changed' });
    await call('DELETE', '/books/3');
    expect((await call('GET', '/books')).body).not.toEqual(first);

    const reloaded = await open(paths);
    expect((await reloaded.call('GET', '/books')).body).toEqual(first);
  });
});

describe('paging', () => {
  const size = query('limit', { type: 'integer' });
  const envelope = (fields: Record<string, object>) => answers({ type: 'object', properties: { data: { type: 'array', items: book }, ...fields } });
  const idsOf = ({ body }: { body: { data: { id: number }[] } }) => body.data.map(({ id }) => id);
  const every = Array.from({ length: 24 }, (_, index) => index + 1);

  it.each([
    ['number', 'page', {}, ['?limit=10', '?limit=10&page=2', '?limit=10&page=3']],
    ['number from zero', 'page', { minimum: 0 }, ['?limit=10&page=0', '?limit=10&page=1', '?limit=10&page=2']],
    ['offset', 'offset', {}, ['?limit=10', '?limit=10&offset=10', '?limit=10&offset=20']],
  ])('by %s gives every record once and the total [spec: simulation/paged-as-declared]', async (_, name, bounds, pages) => {
    const list = envelope({ total: { type: 'integer' } });
    const { call } = await open(collection('/books', { parameters: [query(name, { type: 'integer', ...bounds }), size], list }));

    const answered = await Promise.all(pages.map((page) => call('GET', `/books${page}`)));
    expect(answered.flatMap(idsOf)).toEqual(every);
    expect(answered.map(({ body }) => body.total)).toEqual([24, 24, 24]);
  });

  it('by the last record says whether there is more [spec: simulation/paged-as-declared]', async () => {
    const list = envelope({ has_more: { type: 'boolean' } });
    const { call } = await open(collection('/books', { parameters: [query('starting_after'), size], list }));

    const answered = await Promise.all(['', '&starting_after=10', '&starting_after=20'].map((page) => call('GET', `/books?limit=10${page}`)));
    expect(answered.flatMap(idsOf)).toEqual(every);
    expect(answered.map(({ body }) => body.has_more)).toEqual([true, true, false]);
  });

  it.each([
    ['a cursor', [query('cursor'), size], { next_cursor: { type: 'string' } }, 'next_cursor'],
    ['an address', [query('page', { type: 'integer' }), size], { next: { type: 'string' } }, 'next'],
    ['an address without a parameter', [], { next: { type: 'string' } }, 'next'],
  ])('follows %s the response gives [spec: simulation/paged-as-declared]', async (_, parameters, fields, next) => {
    const { call } = await open(collection('/books', { parameters, list: envelope(fields) }));

    const seen: number[] = [];
    let address: string | null = '/books?limit=10';
    while (address) {
      const answer = await call('GET', address);
      seen.push(...idsOf(answer));
      const position: string | null = answer.body[next];
      address = position && (next === 'next_cursor' ? `/books?limit=10&cursor=${position}` : position);
    }
    expect(seen).toEqual(every);
  });

  it('counts the records of a list without pages [spec: simulation/paged-as-declared]', async () => {
    const { call } = await open(collection('/books', { list: envelope({ total: { type: 'integer' } }) }));

    const answer = await call('GET', '/books');
    expect(idsOf(answer)).toEqual(every);
    expect(answer.body.total).toBe(24);
  });

  it('links to the next page when the response has no place for it [spec: simulation/paged-as-declared]', async () => {
    const { call } = await open(collection('/books', { parameters: [query('after'), size] }));

    const seen: number[] = [];
    let address: string | undefined = '/books?limit=10';
    while (address) {
      const { body, link } = await call('GET', address);
      seen.push(...body.map(({ id }: { id: number }) => id));
      address = link?.match(/^<(.+)>; rel="next"$/)?.[1];
    }
    expect(seen).toEqual(every);
  });
});

describe('narrowing', () => {
  it('lists the records with the given values [spec: simulation/narrowed-by-a-field]', async () => {
    const parameters = [query('status', { type: 'array', items: { type: 'string' } }), query('inPrint', { type: 'boolean' })];
    const { call } = await open(collection('/books', { parameters }));
    const all: { status: string; inPrint: boolean }[] = (await call('GET', '/books')).body;

    expect((await call('GET', '/books?status=draft&inPrint=true')).body).toEqual(all.filter(({ status, inPrint }) => status === 'draft' && inPrint));
    expect((await call('GET', '/books?status=draft,published')).body).toEqual(all);
  });

  it('finds records by a text [spec: simulation/narrowed-by-a-field]', async () => {
    const { call } = await open(collection('/books', { parameters: [query('q')] }));
    await call('POST', '/books', { title: 'Middlemarch' });

    expect(titles((await call('GET', '/books?q=MIDDLEM')).body)).toEqual(['Middlemarch']);
    expect((await call('GET', '/books?q=nothing%20like%20it')).body).toEqual([]);
  });

  it('lists everything for a choice that no record holds [spec: simulation/narrowed-by-a-field]', async () => {
    const { call } = await open(collection('/books', { parameters: [query('status', { type: 'string', enum: ['draft', 'published', 'all'] })] }));

    expect((await call('GET', '/books?status=all')).body).toHaveLength(24);
  });

  it('takes several values the way the document joins them [spec: simulation/narrowed-by-a-field]', async () => {
    const tags = query('tags', { type: 'array', items: { type: 'string' } }, { style: 'pipeDelimited', explode: false });
    const { call } = await open(collection('/books', { parameters: [tags] }));
    await call('POST', '/books', { title: 'Emma', tags: ['mantua'] });

    expect(titles((await call('GET', '/books?tags=mantua%7Cnowhere')).body)).toEqual(['Emma']);
  });

  it('looks into lists of values, and not into nested records [spec: simulation/narrowed-by-a-field]', async () => {
    const record = { ...book, properties: { ...book.properties, publisher: { type: 'object', properties: { city: { type: 'string' } } } } };
    const { call } = await open(collection('/books', { record, parameters: [query('q'), query('tags', { type: 'array', items: { type: 'string' } })] }));
    await call('POST', '/books', { title: 'Emma', tags: ['mantua', 'verona'] });

    expect(titles((await call('GET', '/books?tags=mantua')).body)).toEqual(['Emma']);
    expect(titles((await call('GET', '/books?q=verona')).body)).toEqual(['Emma']);
    expect((await call('GET', '/books?q=%5Bobject')).body).toEqual([]);
  });

  it('gives a list that needs a value records with that value [spec: simulation/narrowed-by-a-field]', async () => {
    const { call } = await open(collection('/books', { parameters: [query('author', { type: 'string' }, { required: true })] }));

    const { body } = await call('GET', '/books?author=ada');
    expect(body).toHaveLength(24);
    expect(body.every(({ author }: { author: string }) => author === 'ada')).toBe(true);
    expect((await call('GET', '/books?author=ada')).body).toEqual(body);
  });
});

describe('what was entered', () => {
  it('is kept in the types of the document when it comes as a form [spec: simulation/kept-as-entered]', async () => {
    const { call } = await open(collection('/books', { mediaType: 'application/x-www-form-urlencoded' }));

    const created = await call('POST', '/books', 'title=Emma&pages=320&inPrint=true&tags%5B0%5D=a&tags%5B1%5D=b');
    expect(created.body).toEqual({ id: 25, title: 'Emma', pages: 320, inPrint: true, tags: ['a', 'b'], createdAt: expect.any(String) });
    expect((await call('GET', '/books')).body[0]).toEqual(created.body);
    expect((await call('PATCH', '/books/25', 'inPrint=false&tags=only')).body).toEqual({ ...created.body, inPrint: false, tags: ['only'] });
  });

  it.each([
    ['form', ','],
    ['pipeDelimited', '|'],
    ['spaceDelimited', '%20'],
  ])('is kept when a form joins its values the %s way [spec: simulation/kept-as-entered]', async (style, separator) => {
    const paths = collection('/books', { mediaType: 'application/x-www-form-urlencoded' });
    Object.assign((paths['/books'] as any).post.requestBody.content['application/x-www-form-urlencoded'], { encoding: { tags: { style, explode: false } } });
    const { call } = await open(paths);

    expect((await call('POST', '/books', `title=Emma&tags=a%2C1${separator}b`)).body.tags).toEqual(['a,1', 'b']);
  });

  it('is kept in its own type when the document allows several [spec: simulation/kept-as-entered]', async () => {
    const value = { anyOf: [{ type: 'string' }, { type: 'integer' }, { type: 'boolean' }] };
    const record = { type: 'object', properties: { id: { type: 'integer' }, value } };
    const { call } = await open({ '/marks': { get: answers({ type: 'array', items: record }), post: { ...takes(record), ...answers(record) } } });

    const kept = [];
    for (const entered of [5, true, 'five']) kept.push((await call('POST', '/marks', { value: entered })).body.value);
    expect(kept).toEqual([5, true, 'five']);
  });

  it('is not made up when it was left empty [spec: simulation/kept-as-entered]', async () => {
    const { call } = await open(collection('/books', { mediaType: 'application/x-www-form-urlencoded' }));

    expect((await call('POST', '/books', 'title=Emma&pages=')).body).not.toHaveProperty('pages');
  });

  it('gives way when it took the next identifier [spec: simulation/kept-as-entered]', async () => {
    const record = { type: 'object', properties: { id: { type: 'integer' }, title: { type: 'string' } } };
    const { call } = await open({ '/marks': { get: answers({ type: 'array', items: record }), post: { ...takes(record), ...answers(record) } }, '/marks/{id}': { parameters: [at('id')], get: answers(record) } });

    await call('POST', '/marks', { id: 26, title: 'chosen' });
    expect((await call('POST', '/marks', { title: 'next' })).body).toEqual({ id: 27, title: 'next' });
  });

  it('is answered even when it is not what the document describes [spec: simulation/kept-as-entered]', async () => {
    const record = { type: 'object', properties: { id: { type: 'integer' }, meta: { type: 'object' } } };
    const { call } = await open({ '/marks': { get: answers({ type: 'array', items: record }), post: { ...takes(record, 'application/x-www-form-urlencoded'), ...answers(record) } } });

    expect((await call('POST', '/marks', 'meta=%7Boops')).status).toBe(200);
  });

  it('is kept when it comes as a form in parts [spec: simulation/kept-as-entered]', async () => {
    const { call } = await open(collection('/books', { mediaType: 'multipart/form-data' }));
    const part = (name: string, value: string) => `--parts-of-the-form-of-one-book\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
    const form = [part('title', 'Emma'), part('pages', '320'), part('tags', 'a'), part('tags', 'b'), '--parts-of-the-form-of-one-book--\r\n'].join('');

    expect((await call('POST', '/books', form)).body).toMatchObject({ title: 'Emma', pages: 320, tags: ['a', 'b'] });
  });

  it('replaces a record or changes only what was given [spec: simulation/kept-as-entered]', async () => {
    const { call } = await open(collection('/books'));
    const before = (await call('GET', '/books/2')).body;

    expect((await call('PATCH', '/books/2', { title: 'Emma' })).body).toEqual({ ...before, title: 'Emma' });
    expect((await call('PUT', '/books/2', { title: 'Persuasion' })).body).toEqual({ id: 2, title: 'Persuasion', createdAt: before.createdAt });
    expect((await call('GET', '/books/2')).body.title).toBe('Persuasion');
  });

  it('can name the record, once [spec: simulation/kept-as-entered]', async () => {
    const named = { type: 'object', required: ['name'], properties: { name: { type: 'string' }, note: { type: 'string' } } };
    const { call } = await open({
      '/shelves': { get: answers({ type: 'array', items: named }), post: { ...takes(named), ...answers(named) } },
      '/shelves/{name}': { parameters: [at('name')], get: answers(named), patch: { ...takes(named), ...answers(named) }, delete: answers(named) },
    });

    await call('POST', '/shelves', { name: 'by the/door' });
    expect((await call('GET', '/shelves/by%20the%2Fdoor')).body).toEqual({ name: 'by the/door' });
    expect((await call('POST', '/shelves', { name: 'by the/door' })).status).toBe(409);
    expect((await call('PATCH', '/shelves/shelf-2', { name: 'by the/door' })).status).toBe(409);
    expect((await call('DELETE', '/shelves/by%20the%2Fdoor')).status).toBe(204);
    expect((await call('GET', '/shelves/by%20the%2Fdoor')).status).toBe(404);
  });
});

it('keeps the records under each record apart [spec: simulation/records-under-a-record]', async () => {
  const chapter = { type: 'object', properties: { id: { type: 'integer' }, bookId: { type: 'integer' }, title: { type: 'string' } } };
  const { call } = await open({
    ...collection('/books'),
    '/books/{bookId}/chapters': { parameters: [at('bookId')], get: answers({ type: 'array', items: chapter }), post: { ...takes(chapter), ...answers(chapter) } },
  });

  const added = await call('POST', '/books/1/chapters', { title: 'Epilogue' });
  expect(added.body.bookId).toBe(1);
  const [ofFirst, ofSecond] = [(await call('GET', '/books/1/chapters')).body, (await call('GET', '/books/2/chapters')).body];
  expect(titles(ofFirst)).toContain('Epilogue');
  expect(titles(ofSecond)).not.toContain('Epilogue');
  expect(ofSecond.every(({ bookId }: { bookId: number }) => bookId === 2)).toBe(true);
});

it('puts the address beside the name of a record [spec: simulation/records-under-a-record]', async () => {
  const pod = { type: 'object', properties: { metadata: { type: 'object', properties: { name: { type: 'string' }, namespace: { type: 'string' } } } } };
  const { call } = await open({
    '/spaces/{namespace}/pods': { parameters: [at('namespace')], get: answers({ type: 'array', items: pod }), post: { ...takes(pod), ...answers(pod) } },
    '/spaces/{namespace}/pods/{name}': { parameters: [at('namespace'), at('name')], get: answers(pod) },
  });

  const { body } = await call('GET', '/spaces/a/pods');
  expect(new Set(body.map(({ metadata }: { metadata: { namespace: string } }) => metadata.namespace))).toEqual(new Set(['a']));
  expect((await call('POST', '/spaces/a/pods', { metadata: { name: 'mine' } })).body).toEqual({ metadata: { name: 'mine', namespace: 'a' } });
});

it('is reached under an address that needs encoding [spec: simulation/paged-as-declared]', async () => {
  const { call } = await open(collection('/bücher'), { servers: [{ url: 'https://api.example.com/my api' }] });

  expect((await call('GET', 'https://api.example.com/my api/bücher')).body).toHaveLength(24);
  expect((await call('GET', 'https://api.example.com/my api/bücher/2')).status).toBe(200);
});

it('manages the records an adapter describes [spec: simulation/kept-as-entered]', async () => {
  const text = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const document = JSON.parse(text('../../../../../../packages/openapi-rest-admin/src/shared/api/openapi/__tests__/fixtures/petstore3.json'));
  const { call } = await open(document.paths, { ...document, adapter: JSON.parse(text('../../../../../../example/adapters/petstore3.json')) });
  const base = 'https://example.com/api/v3';
  const [pet] = (await call('GET', `${base}/pet/findByStatus?status=available`)).body;

  expect((await call('PUT', `${base}/pet`, { ...pet, name: 'Waffles' })).body).toEqual({ ...pet, name: 'Waffles' });
  expect((await call('GET', `${base}/pet/${pet.id}`)).body.name).toBe('Waffles');
  expect((await call('POST', `${base}/pet/${pet.id}?name=Pancake`)).status).toBe(200);
});

describe('records without a list [spec: simulation/records-without-a-list]', () => {
  const { '/books': books, '/books/{id}': byId } = collection('/books');
  const paths = { '/books': { post: books.post }, '/books/{id}': byId };

  it('are opened, added, changed, and deleted by their identifier', async () => {
    const { call } = await open(paths);

    const { body: added } = await call('POST', '/books', { title: 'Dune' });
    expect((await call('GET', `/books/${added.id}`)).body.title).toBe('Dune');
    expect((await call('PATCH', `/books/${added.id}`, { title: 'Emma' })).body.title).toBe('Emma');
    expect((await call('DELETE', `/books/${added.id}`)).status).toBe(204);
    expect((await call('GET', `/books/${added.id}`)).status).toBe(404);
  });

  it('are named when the identifier belongs to none', async () => {
    const { call } = await open(paths);

    const { status, body } = await call('GET', '/books/none');
    expect(status).toBe(404);
    const [, known] = /It has (\w+)/.exec(body.message)!;
    expect((await call('GET', `/books/${known}`)).status).toBe(200);
  });

  it('say which values exist when no field stands for them, also for one that was added [spec: simulation/unrecognized-identifier]', async () => {
    const summary = { type: 'object', properties: { total: { type: 'integer' } } };
    const { call } = await open({
      '/summaries': { post: { ...takes(summary), ...answers(summary) } },
      '/summaries/{dimension}': { parameters: [at('dimension')], get: answers(summary), delete: accepted },
    });

    const valuesNow = async () => (await call('GET', '/summaries/none')).body.message.match(/summary[\w-]+|summaries-\d+/g) as string[];
    const before = await valuesNow();
    await call('POST', '/summaries', { total: 41 });
    const [added] = (await valuesNow()).filter((value) => !before.includes(value));
    expect((await call('GET', `/summaries/${added}`)).body).toEqual({ total: 41 });
    await call('DELETE', `/summaries/${before[0]}`);
    expect((await call('GET', `/summaries/${before[0]}`)).status).toBe(404);
  });
});

describe('a single object [spec: simulation/single-object]', () => {
  const settings = { type: 'object', properties: { theme: { type: 'string' }, size: { type: 'integer' }, alerts: { type: 'object', properties: { enabled: { type: 'boolean' }, url: { type: 'string', example: '/alerts' } } } } };
  const sent = { type: 'object', properties: { theme: { type: 'string' }, size: { type: 'integer' }, alerts: { type: 'boolean' } } };
  const gone = { responses: { 204: { description: 'Gone' } } };
  const read = answers({ type: 'object', properties: { settings } });
  const change = { ...takes(sent), ...read };

  it('keeps what was saved, apart for each record it belongs to', async () => {
    const { call } = await open({ ...collection('/books'), '/books/{id}/settings': { parameters: [at('id')], get: read, put: change } });
    const { body: other } = await call('GET', '/books/2/settings');

    await call('PUT', '/books/1/settings', { theme: 'dark', size: '3', alerts: true });
    expect((await call('GET', '/books/1/settings')).body).toEqual({ settings: { theme: 'dark', size: 3, alerts: { enabled: true, url: '/alerts' } } });
    expect((await call('GET', '/books/2/settings')).body).toEqual(other);
  });

  it('is gone once it is deleted, until it is created again', async () => {
    const { call } = await open({ '/settings': { get: read, put: change, delete: gone } });

    expect((await call('DELETE', '/settings')).status).toBe(204);
    expect((await call('GET', '/settings')).status).toBe(404);
    expect((await call('PUT', '/settings', { theme: 'dark' })).body).toEqual({ settings: { theme: 'dark' } });
    expect((await call('GET', '/settings')).status).toBe(200);
  });

  it('is not brought back by a change once another operation creates it', async () => {
    const { call } = await open({ '/settings': { get: read, post: change, patch: change, put: change, delete: gone } });

    await call('DELETE', '/settings');
    expect((await call('PATCH', '/settings', { theme: 'dark' })).status).toBe(404);
    expect((await call('PUT', '/settings', { theme: 'dark' })).status).toBe(404);
    expect((await call('POST', '/settings', { theme: 'light' })).body).toEqual({ settings: { theme: 'light' } });
  });

  it('is as it was at first once it is deleted, when nothing creates it', async () => {
    const { call } = await open({ '/settings': { get: read, delete: gone } });
    const { body } = await call('GET', '/settings');

    await call('DELETE', '/settings');
    expect((await call('GET', '/settings')).body).toEqual(body);
  });

  it('holds a few values when the document names no fields', async () => {
    const { call } = await open({ '/inventory': { get: answers({ type: 'object', additionalProperties: { type: 'integer' } }) } });

    expect(Object.values((await call('GET', '/inventory')).body)).toEqual(Array(3).fill(expect.any(Number)));
  });
});

const gives = (mediaType: string, schema: object = { type: 'string' }) => ({ responses: { 200: { description: 'OK', content: { [mediaType]: { schema } } } } });

it('refuses what the admin leaves out, and what the document does not have [spec: simulation/refuses-the-rest]', async () => {
  const { call } = await open({ ...collection('/books'), '/changes': { get: gives('text/event-stream') } });

  const refused = await call('GET', '/changes');
  expect(refused.status).toBe(501);
  expect(refused.body.message).toContain('the admin does not offer it');
  expect((await call('GET', '/unknown')).status).toBe(404);
});

const accepted = { responses: { 202: { description: 'Accepted' } } };

describe('actions [spec: simulation/actions-answered]', () => {
  it('answer what the document describes, or that it is done', async () => {
    const ticket = { type: 'object', properties: { ticket: { type: 'string' } } };
    const { call } = await open({
      ...collection('/books'),
      '/books/{id}/print': { parameters: [at('id')], post: accepted },
      '/books/import': { post: answers(ticket) },
      '/login': { post: answers(ticket, { ticket: 'T-1' }) },
      '/seen': { put: { responses: { 205: { description: 'Reset', content: { 'application/json': { schema: ticket } } } } } },
    });

    expect(await call('POST', '/books/1/print')).toMatchObject({ status: 204, body: undefined });
    expect((await call('POST', '/books/import')).body).toEqual({ ticket: expect.any(String) });
    expect((await call('POST', '/login')).body).toEqual({ ticket: 'T-1' });
    expect((await call('PUT', '/seen')).status).toBe(205);
    expect((await call('POST', '/books/900/print')).status).toBe(404);
  });

  it('keep what was entered when they answer with the record', async () => {
    const { call } = await open({ ...collection('/books'), '/books/{id}/publish': { parameters: [at('id')], post: { ...takes(book), ...answers(book) } } });

    expect((await call('POST', '/books/2/publish', { status: 'published', author: 'Ada' })).body).toMatchObject({ id: 2, author: 'Ada' });
    expect((await call('GET', '/books/2')).body).toMatchObject({ status: 'published', author: 'Ada' });
  });
});

describe('a whole list [spec: simulation/whole-list]', () => {
  const books = collection('/books');
  const whole = { ...books, '/books': { ...books['/books'], put: { ...takes({ type: 'array', items: book }), ...accepted }, delete: accepted } };

  it('is emptied, or loses only the records that are named', async () => {
    const { call } = await open(whole);

    await call('DELETE', '/books', [1, 2]);
    expect((await call('GET', '/books')).body.slice(0, 1)).toMatchObject([{ id: 3 }]);
    await call('DELETE', '/books');
    expect((await call('GET', '/books')).body).toEqual([]);
  });

  it('stays when an adapter says that only what is named is touched, and nothing is', async () => {
    const adapter = { version: 1, resources: { '/books': { actions: { delete: { reachesAll: false }, put: { reachesAll: false } } } } } as const;
    const { call } = await open(whole, { adapter });

    await call('DELETE', '/books');
    await call('PUT', '/books', [{ id: 2, title: 'Dune' }]);
    const { body } = await call('GET', '/books');
    expect(body).toHaveLength(24);
    expect(body[1]).toMatchObject({ id: 2, title: 'Dune' });
  });

  it('is replaced by what is sent', async () => {
    const { call } = await open(whole);

    await call('PUT', '/books', [{ title: 'Dune' }, { title: 'Emma' }]);
    expect(titles((await call('GET', '/books')).body)).toEqual(['Dune', 'Emma']);
  });

  it('keeps every record when it is given a condition that simulated data does not follow [spec: simulation/says-what-it-ignores]', async () => {
    const parameters = [query('labelSelector')];
    const { call } = await open({ ...whole, '/books': { ...whole['/books'], get: { ...books['/books'].get, parameters }, delete: { ...accepted, parameters } } });

    const refused = await call('DELETE', '/books?labelSelector=app%3Dweb');
    expect(refused.status).toBe(501);
    expect(refused.body.message).toBe('Simulated data does not apply labelSelector, so nothing was deleted.');
    expect((await call('GET', '/books')).body).toHaveLength(24);
  });

  it('gains the value that is put into it [spec: simulation/whole-list]', async () => {
    const { call } = await open({ '/followed': { get: answers({ type: 'array', items: { type: 'object', properties: { login: { type: 'string' } } } }) }, '/followed/{login}': { put: { parameters: [at('login')], ...accepted } } });

    await call('PUT', '/followed/ada');
    await call('PUT', '/followed/ada');
    const { body } = await call('GET', '/followed');
    expect(body).toHaveLength(25);
    expect(body[0]).toMatchObject({ login: 'ada' });
  });
});

it('says which conditions of a list it does not follow [spec: simulation/says-what-it-ignores]', async () => {
  const onNotApplied = vi.fn();
  const parameters = [query('labelSelector'), query('status'), query('q'), query('sort', { type: 'string', enum: ['title'] }), query('expand')];
  const { call } = await open(collection('/books', { parameters }), { onNotApplied, adapter: { version: 1, resources: { '/books': { operations: { list: { query: { expand: 'author' } } } } } } });

  await call('GET', '/books?labelSelector=a&status=draft&q=x&sort=title&expand=author');
  await call('GET', '/books?labelSelector=');
  expect(onNotApplied.mock.calls).toEqual([
    ['/books', ['labelSelector']],
    ['/books', []],
  ]);
});

describe('what is no record [spec: simulation/content]', () => {
  it('is text, with the example of the document when it has one', async () => {
    const { call } = await open({
      '/motto': { get: gives('text/plain', { type: 'string', example: 'Keep it simple.' }) },
      '/page': { get: gives('text/html') },
      '/render': { post: gives('text/html') },
      '/limit': { get: gives('application/json', { type: 'integer', example: 7 }) },
    });

    expect(await call('GET', '/motto')).toMatchObject({ type: 'text/plain; charset=utf-8', body: 'Keep it simple.' });
    expect(await call('GET', '/page')).toMatchObject({ type: 'text/html; charset=utf-8', body: 'This text is simulated. The API itself answers GET /page here.' });
    expect(await call('POST', '/render')).toMatchObject({ type: 'text/html; charset=utf-8', body: expect.stringContaining('POST /render') });
    expect((await call('GET', '/limit')).body).toEqual(expect.any(Number));
  });

  it('is a file that says it is simulated', async () => {
    const { call } = await open({
      '/report': { get: gives('application/pdf', { type: 'string', format: 'binary' }) },
      '/archive/{name}': { get: { parameters: [at('name')], responses: { 302: { description: 'Elsewhere' } } } },
    });

    for (const [path, name] of [['/report', 'simulated-report.txt'], ['/archive/a%2Fb', 'simulated-a-b.txt']]) {
      expect(await call('GET', path)).toMatchObject({ status: 200, file: `attachment; filename*=UTF-8''${name}`, body: expect.stringContaining('This file is simulated.') });
    }
  });

  it('is a yes that follows what was put there and taken away', async () => {
    const gone = { responses: { 204: { description: 'Done' } } };
    const { call } = await open({ '/starred/{name}': { parameters: [at('name')], get: gone, put: gone, delete: gone } });
    const answerNow = async () => (await call('GET', '/starred/a')).status;

    expect(await answerNow()).toBe(204);
    await call('DELETE', '/starred/a');
    expect(await answerNow()).toBe(404);
    expect((await call('GET', '/starred/b')).status).toBe(204);
    await call('PUT', '/starred/a');
    expect(await answerNow()).toBe(204);
  });

  it('is said to be not described when the document describes nothing', async () => {
    const { call } = await open({ '/health': { get: { responses: { 200: { description: 'OK' } } } } });

    expect((await call('GET', '/health')).body).toContain('does not describe this answer');
  });
});

it('lists plain values, and replaces them [spec: simulation/plain-values]', async () => {
  const names = { type: 'array', items: { type: 'string' } };
  const { call } = await open({ '/topics': { get: answers(names, ['a', 'b']), put: { ...takes(names), ...accepted } } });

  const { body } = await call('GET', '/topics');
  expect(body.slice(0, 2)).toEqual(['a', 'b']);
  expect(body.every((value: unknown) => typeof value === 'string')).toBe(true);
  expect(new Set(body).size).toBe(body.length);
  await call('PUT', '/topics', ['c', 'd']);
  expect((await call('GET', '/topics')).body).toEqual(['c', 'd']);
});

it('gives records that the document does not describe an identifier and a name [spec: simulation/records-not-described]', async () => {
  const { call } = await open({ '/things': { get: answers({ type: 'array', items: { type: 'object' } }) }, '/things/{id}': { parameters: [at('id')], get: answers({ type: 'object' }) } });

  const [thing] = (await call('GET', '/things')).body;
  expect(thing).toEqual({ id: expect.any(String), name: expect.any(String) });
  expect((await call('GET', `/things/${thing.id}`)).body).toEqual(thing);
});

describe('contact data', () => {
  const addresses = (record: Record<string, unknown>) => ({
    email: { type: 'string', format: 'email' },
    idn: { type: 'string', format: 'idn-email' },
    site: { type: 'string', format: 'uri' },
    page: { type: 'string', format: 'url' },
    server: { type: 'string', format: 'hostname' },
    idnServer: { type: 'string', format: 'idn-hostname' },
    v4: { type: 'string', format: 'ipv4' },
    v6: { type: 'string', format: 'ipv6' },
    ...record,
  });
  const reserved = /(^|\.)example\.(com|org|net)$/;
  const ranges = /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/;

  it('is fictional where a format asks for it [spec: simulation/fictional-contacts]', async () => {
    const record = { ...book, properties: { ...book.properties, ...addresses({}) } };
    const { call } = await open(collection('/books', { record }));

    const { body } = await call('GET', '/books');
    for (const { email, idn, site, page, server, idnServer, v4, v6 } of body) {
      for (const mail of [email, idn]) expect(mail.split('@')[1]).toMatch(reserved);
      for (const address of [site, page]) expect(new URL(address).hostname).toMatch(reserved);
      for (const host of [server, idnServer]) expect(host).toMatch(reserved);
      expect(v4).toMatch(ranges);
      expect(v6).toMatch(/^2001:db8:/);
    }
  });

  it('is fictional for fields that are named for it [spec: simulation/fictional-contacts]', async () => {
    const text = { type: 'string' };
    const record = { ...book, properties: { ...book.properties, email: text, phone: text, ip: text, ipAddress: text, host: text, hostname: text, domain: text, website: text } };
    const { call } = await open(collection('/books', { record }));

    for (const { email, phone, ip, ipAddress, host, hostname, domain, website } of (await call('GET', '/books')).body) {
      expect(email.split('@')[1]).toMatch(reserved);
      expect(phone).toMatch(/^\+1 [2-9]\d\d 555 01\d\d$/);
      expect(ip).toMatch(ranges);
      expect(ipAddress).toMatch(ranges);
      for (const name of [host, hostname, domain]) expect(name).toMatch(reserved);
      expect(new URL(website).hostname).toMatch(reserved);
    }
  });

  it('leaves the examples of the document as they are [spec: simulation/fictional-contacts]', async () => {
    const record = { ...book, properties: { ...book.properties, email: { type: 'string', format: 'email', example: 'ann@corp.test' } } };
    const { call } = await open(collection('/books', { record }));

    expect((await call('GET', '/books')).body[0].email).toBe('ann@corp.test');
  });
});

describe('ordering', () => {
  const order = (...parameters: Record<string, unknown>[]) => parameters;
  const fields = ['title', 'pages', 'createdAt'];
  const open_ = async (parameters: Record<string, unknown>[]) => {
    const { call } = await open(collection('/books', { parameters }));
    await call('POST', '/books', { title: 'Zed', pages: 5 });
    await call('POST', '/books', { title: 'Abe', pages: 950 });
    await call('POST', '/books', { title: 'Mid' });
    return call;
  };
  const pagesOf = (answer: { body: { pages?: number }[] }) => answer.body.map(({ pages }) => pages);
  const sorted = (values: (number | undefined)[], isDescending = false) => {
    const present = values.filter((value): value is number => value !== undefined).sort((a, b) => (isDescending ? b - a : a - b));
    return [...present, ...values.filter((value) => value === undefined)];
  };

  it('follows a field and a direction that are asked apart [spec: simulation/ordered-as-asked]', async () => {
    const call = await open_(order(query('sort', { type: 'string', enum: fields }), query('direction', { type: 'string', enum: ['asc', 'desc'] })));

    const ascending = pagesOf(await call('GET', '/books?sort=pages&direction=asc'));
    const descending = pagesOf(await call('GET', '/books?sort=pages&direction=desc'));
    expect(ascending).toEqual(sorted(ascending));
    expect(descending).toEqual(sorted(descending, true));
    expect(ascending[0]).toBeLessThan(descending[0]!);
    expect(descending[0]).toBe(950);
  });

  it('follows a sign or a suffix on the field [spec: simulation/ordered-as-asked]', async () => {
    const call = await open_(order(query('order_by', { type: 'string', enum: ['title', '-title', 'pages_asc', 'pages_desc'] })));

    expect(titles((await call('GET', '/books?order_by=-title')).body)[0]).toBe('Zed');
    expect(titles((await call('GET', '/books?order_by=%2Btitle')).body)[0]).toBe('Abe');
    expect(pagesOf(await call('GET', '/books?order_by=pages_desc'))[0]).toBe(950);
    expect(pagesOf(await call('GET', '/books?order_by=pages%20asc'))[0]).toBeLessThan(950);
  });

  it('sorts numbers as numbers and puts missing values last [spec: simulation/ordered-as-asked]', async () => {
    const call = await open_(order(query('sort', { type: 'array', items: { type: 'string', enum: ['pages', '-pages'] } })));

    for (const [value, isDescending] of [['pages', false], ['-pages', true]] as const) {
      const shown = pagesOf(await call('GET', `/books?sort=${value}`));
      expect(shown).toEqual(sorted(shown, isDescending));
      expect(shown.at(-1)).toBeUndefined();
    }
  });

  it('keeps the order when no field fits, and uses the one that does [spec: simulation/ordered-as-asked]', async () => {
    const call = await open_(order(query('sort', { type: 'string', enum: ['rating', 'created', 't'] })));
    const made = (await call('GET', '/books')).body.map(({ id }: { id: number }) => id);

    expect((await call('GET', '/books?sort=rating')).body.map(({ id }: { id: number }) => id)).toEqual(made);
    expect((await call('GET', '/books?sort=t')).body.map(({ id }: { id: number }) => id)).toEqual(made);
    const byCreated = await call('GET', '/books?sort=created');
    expect(byCreated.status).toBe(200);
    expect(byCreated.body).toHaveLength(27);
  });

  it('keeps the order as made when nothing is asked [spec: simulation/ordered-as-asked]', async () => {
    const call = await open_(order(query('sort', { type: 'string', enum: fields })));

    expect(titles((await call('GET', '/books')).body).slice(0, 3)).toEqual(['Mid', 'Abe', 'Zed']);
  });
});

it('starts again after its document could not be loaded [spec: simulation/starts-again]', async () => {
  vi.stubGlobal('location', { origin: 'https://example.com' });
  const document = { openapi: '3.1.0', info: { title: 'Books', version: '1' }, servers: [{ url: HOME }], paths: collection('/books') };
  const load = vi.fn(async () => Response.json(document)).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const send = simulatedFetch({ openapiDocUrl: 'https://example.com/openapi.json', adapter: undefined, server: HOME, onNotApplied: () => undefined, load });

  await expect(send(new Request(`${HOME}/books`))).rejects.toThrow();
  expect((await send(new Request(`${HOME}/books`))).status).toBe(200);
});
