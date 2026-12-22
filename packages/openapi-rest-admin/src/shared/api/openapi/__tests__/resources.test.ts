import { describe, expect, it } from 'vitest';
import { answers, at, fieldNames, listOf, person, readPaths, readText, reasonsOf, resourceAt } from './sampleApi';
import cloudflare from './fixtures/cloudflare.json?raw';
import gitea from './fixtures/gitea.json?raw';
import kubernetes from './fixtures/k8s.json?raw';
import petstore from './fixtures/petstore2.json?raw';
import twilio from './fixtures/twilio.json?raw';

const operation = { responses: { 204: { description: 'Done' } } };
const people = { type: 'array', items: person };
const envelope = (properties: object) => answers({ type: 'object', properties });
const text = { type: 'string' };

describe('lists', () => {
  it.each([
    ['petstore2', petstore, '/pet/findByStatus', ['id', 'category', 'name', 'photoUrls', 'tags', 'status']],
    ['gitea', gitea, '/repos/{owner}/{repo}/labels', ['color', 'description', 'exclusive', 'id', 'is_archived', 'name', 'url']],
    ['kubernetes', kubernetes, '/api/v1/namespaces/{namespace}/configmaps', ['apiVersion', 'binaryData', 'data', 'immutable', 'kind', 'metadata']],
  ])('%s has resources with fields [spec: resources/list-makes-a-resource]', (_, document, id, fields) => {
    expect(fieldNames(resourceAt(readText(document), id))).toEqual(fields);
  });

  it.each([
    ['a conventional name', envelope({ items: people }), ['items']],
    ['the name of the resource', envelope({ data: { type: 'array', items: { type: 'string' } }, people }), ['people']],
    ['a longer name of the resource', envelope({ known_people: people, owners: people }), ['known_people']],
    ['a conventional name, inside another envelope', envelope({ result: { type: 'object', properties: { items: people } } }), ['result', 'items']],
    ['beside a report of errors', envelope({ errors: people, messages: people, result: people }), ['result']],
  ])('finds a list under %s [spec: resources/list-inside-an-envelope]', (_, get, listAt) => {
    const resource = resourceAt(readPaths({ '/people': { get } }), '/people');

    expect(resource.listAt).toEqual(listAt);
    expect(fieldNames(resource)).toEqual(['id', 'name']);
  });

  it('reads flat records rather than the features of a map [spec: resources/flat-records-preferred]', () => {
    const feature = { type: 'object', properties: { id: { type: 'string' }, geometry: { type: 'object' }, properties: person } };
    const content = { 'application/geo+json': { schema: { type: 'array', items: feature } }, 'application/ld+json': { schema: people } };
    const resource = resourceAt(readPaths({ '/people': { get: { responses: { 200: { content } } } } }), '/people');

    expect(fieldNames(resource)).toEqual(['id', 'name']);
    expect(resource.operations.list?.response?.mediaType).toBe('application/ld+json');
  });

  it('takes the only list of a collection whose records have addresses', () => {
    const get = envelope({ entries: people, tags: { type: 'array', items: { type: 'string' } } });

    expect(resourceAt(readPaths({ '/people': { get }, '/people/{id}': { get: answers(person) } }), '/people').listAt).toEqual(['entries']);
    const paged = { ...get, parameters: [{ name: 'page', in: 'query', schema: {} }] };
    expect(resourceAt(readPaths({ '/people': { get: paged } }), '/people').listAt).toEqual(['entries']);
    expect(resourceAt(readPaths({ '/people': { get } }), '/people').kind).toBe('object');
  });

  it.each(['data', 'items', 'list', 'results', 'result', 'records', 'content'])('knows %s as a name for a list', (name) => {
    const get = envelope({ others: people, [name]: people });

    expect(resourceAt(readPaths({ '/people': { get } }), '/people').listAt).toEqual([name]);
  });

  it.each(['errors', 'warnings', 'messages'])('never takes the %s of a response for its list', (name) => {
    const api = readPaths({ '/people': { get: envelope({ [name]: people }) } });

    expect(resourceAt(api, '/people').kind).toBe('object');
  });

  it('does not choose between lists [spec: resources/unclear-list-is-not-guessed]', () => {
    const get = envelope({ owners: people, guests: people });
    const api = readPaths({ '/overview': { get }, '/visits': { get: { ...get, parameters: [{ name: 'page', in: 'query', schema: {} }] } } });

    expect(api.resources).toMatchObject([{ id: '/overview', kind: 'object' }]);
    expect(api.unassigned).toMatchObject([{ operation: { path: '/visits' }, reason: 'list-unclear', message: expect.stringContaining('"owners", "guests"') }]);
  });

  it('does not take a record that holds a list for a list', () => {
    const cart = envelope({ id: { type: 'string' }, items: people });
    const nested = envelope({ data: { type: 'object', properties: { id: { type: 'string' }, items: people } } });

    const { resources } = readPaths({ '/cart': { get: cart }, '/basket': { get: nested } });
    expect(resources).toMatchObject([{ id: '/cart', kind: 'object', recordAt: [] }, { id: '/basket', kind: 'object', recordAt: ['data'] }]);
  });

  it('reads a default response when no successful one is declared', () => {
    const responses = { 404: answers({ type: 'string' }).responses[200], default: answers(people).responses[200] };

    expect(resourceAt(readPaths({ '/people': { get: { responses } } }), '/people').operations.list?.response?.status).toBe('default');
  });

  it('reads the JSON that a successful response describes', () => {
    const responses = {
      default: answers({ type: 'object' }).responses[200],
      204: { description: 'Nothing' },
      206: { description: 'Some', content: { 'text/csv': { schema: { type: 'string' } }, 'application/hal+json': { schema: people } } },
    };

    expect(resourceAt(readPaths({ '/people': { get: { responses } } }), '/people').operations.list?.response).toMatchObject({
      status: '206',
      mediaType: 'application/hal+json',
    });
  });
});

describe('operations', () => {
  it('belong to the resource by purpose [spec: resources/operations-by-purpose]', () => {
    const api = readPaths({
      '/people': { get: listOf(person, { tags: ['people'] }), post: { ...operation, tags: ['people', 'admin'] } },
      '/people/{id}': { parameters: [at('id')], get: answers(person), put: operation, patch: operation, delete: operation },
    });

    const { operations, tags } = resourceAt(api, '/people');
    expect(Object.fromEntries(Object.entries(operations).map(([role, { method, path }]) => [role, `${method} ${path}`]))).toEqual({
      list: 'GET /people',
      create: 'POST /people',
      read: 'GET /people/{id}',
      replace: 'PUT /people/{id}',
      update: 'PATCH /people/{id}',
      delete: 'DELETE /people/{id}',
    });
    expect(tags).toEqual(['people', 'admin']);
    expect(api.unassigned).toEqual([]);
  });

  it.each([
    ['the record itself', answers(person), []],
    ['the name of one record', envelope({ meta: { type: 'object', properties: { a: {} } }, person }), ['person']],
    ['a conventional name', envelope({ links: { type: 'object', properties: { self: {} } }, data: { type: 'object', properties: { bio: { type: 'string' } } } }), ['data']],
    ['the described record under any name', envelope({ data: { type: 'object', properties: { a: {} } }, found: person }), ['found']],
    ['a record with an identifier and a part of the same name', envelope({ id: { type: 'integer' }, data: person }), []],
    ['no known part', envelope({ status: { type: 'string' } }), []],
  ])('know where a single record is: %s', (_, get, recordAt) => {
    const api = readPaths({ '/people': { get: listOf(person) }, '/people/{id}': { get } });

    expect(resourceAt(api, '/people').recordAt).toEqual(recordAt);
  });

  it('take a parameter of the operation over the same one of its address', () => {
    const address = { name: 'q', in: 'query', schema: { type: 'string' } };
    const own = { name: 'q', in: 'query', required: true, schema: { type: 'integer' } };
    const api = readPaths({ '/people': { parameters: [address], get: listOf(person, { parameters: [own] }) } });

    expect(resourceAt(api, '/people').operations.list?.parameters).toEqual([{ name: 'q', in: 'query', required: true, schema: { type: 'integer' } }]);
  });

  it('that post to a word under a record are actions of the record [spec: resources/word-under-a-record-is-an-action]', () => {
    const api = readPaths({
      '/people': { get: listOf(person) },
      '/people/{id}': { get: answers(person) },
      '/people/{id}/send_reminder': { post: operation },
      '/people/{id}/pets': { get: listOf(person), post: operation },
      '/people/{id}/photo': { post: operation, delete: operation },
      '/people/{id}/notes': { post: operation },
      '/people/{id}/notes/{noteId}': { delete: operation },
      '/people/import': { post: operation },
      '/people/{id}/visits/latest': { post: operation },
      '/zones': { get: listOf(person) },
      '/zones/{type}': { get: listOf(person) },
      '/zones/{type}/purge': { post: operation },
    });

    expect(resourceAt(api, '/people').actions).toMatchObject([{ name: 'send_reminder', title: 'Send reminder', operation: { path: '/people/{id}/send_reminder' }, onRecord: true }]);
    expect(reasonsOf(api)).toEqual({
      'POST /people/{id}/photo': 'never-read',
      'DELETE /people/{id}/photo': 'never-read',
      'POST /people/{id}/notes': 'never-read',
      'DELETE /people/{id}/notes/{noteId}': 'never-read',
      'POST /people/import': 'stands-alone',
      'POST /people/{id}/visits/latest': 'stands-alone',
      'POST /zones/{type}/purge': 'stands-alone',
    });
  });

  it('that belong to no resource say why [spec: resources/left-out-operation-has-a-reason]', () => {
    const api = readPaths({
      '/people': { get: listOf(person), delete: operation, head: operation },
      '/people/{id}': { get: answers(person), post: operation },
      '/people/{personId}': { get: answers(person) },
      '/invitations/send': { post: operation },
      '/invitations/{id}': { delete: operation },
      '/settings': { get: answers({ type: 'object', properties: { theme: text } }), post: operation },
      '/motto': { get: answers(text), put: operation },
      '/reports': { get: { responses: { 200: { description: 'A file' } } } },
      '/tags': { get: listOf({ type: 'string' }) },
      '/zones': { get: listOf(person) },
      '/zones/{type}': { get: listOf(person), delete: operation },
    });

    expect(reasonsOf(api)).toEqual({
      'DELETE /people': 'acts-on-whole-collection',
      'HEAD /people': 'method-outside-conventions',
      'POST /people/{id}': 'posts-to-a-record',
      'GET /people/{personId}': 'address-already-taken',
      'POST /invitations/send': 'stands-alone',
      'DELETE /invitations/{id}': 'never-read',
      'POST /settings': 'posts-to-a-record',
      'GET /motto': 'plain-value',
      'PUT /motto': 'list-not-recognized',
      'GET /reports': 'response-not-described',
      'GET /tags': 'records-without-fields',
      'DELETE /zones/{type}': 'acts-on-whole-collection',
    });
    expect(api.unassigned.every(({ message }) => message.endsWith('.'))).toBe(true);
  });

  it.each(Object.entries({ cloudflare, gitea, kubernetes, petstore, twilio }))('of %s are each assigned once or explained [spec: resources/left-out-operation-has-a-reason]', (_, document) => {
    const api = readText(document);
    const assigned = api.resources.flatMap((resource) => [...Object.values(resource.operations), ...resource.actions.map((action) => action.operation)]);

    expect(new Set([...assigned, ...api.unassigned.map((left) => left.operation)])).toEqual(new Set(api.operations));
    expect(assigned.length + api.unassigned.length).toBe(api.operations.length);
    expect(api.problems).toEqual([]);
  });
});

describe('records without a list', () => {
  it('are a resource that is opened by the identifier [spec: resources/records-without-a-list]', () => {
    const api = readPaths({
      '/people': { post: operation },
      '/people/{id}': { parameters: [at('id')], get: answers(person), put: operation, delete: operation },
      '/people/{id}/send_reminder': { post: operation },
      '/people/{id}/pets': { get: listOf(person) },
    });
    const resource = resourceAt(api, '/people');

    expect(resource).toMatchObject({ kind: 'records', title: 'People', recordAddress: '/people/{id}', identifier: { recognized: true, at: ['id'] }, actions: [{ name: 'send_reminder' }] });
    expect(Object.keys(resource.operations).sort()).toEqual(['create', 'delete', 'read', 'replace']);
    expect(resourceAt(api, '/people/{id}/pets')).toMatchObject({ parent: { id: '/people' }, missingParameters: ['id'] });
    expect(api.unassigned).toEqual([]);
  });

  it('are found beside an answer that is no list of them', () => {
    const api = readPaths({ '/people': { get: answers(text) }, '/people/{id}': { get: envelope({ person }) } });

    expect(resourceAt(api, '/people')).toMatchObject({ recordAt: ['person'], operations: { read: { path: '/people/{id}' } } });
    expect(reasonsOf(api)).toEqual({ 'GET /people': 'plain-value' });
  });

  it('are a list when the answer to a value is one', () => {
    const api = readPaths({ '/statuses/{sha}': { get: listOf(person) } });

    expect(resourceAt(api, '/statuses/{sha}')).toMatchObject({ kind: 'records', missingParameters: ['sha'], operations: { list: { path: '/statuses/{sha}' } } });
  });
});

describe('a single object', () => {
  const settings = envelope({ theme: text, size: text });
  const sends = (properties: object) => ({ ...operation, requestBody: { content: { 'application/json': { schema: { type: 'object', properties } } } } });

  it('is a resource with the operations at its address [spec: resources/single-object]', () => {
    const api = readPaths({ '/settings': { get: { ...settings, summary: 'Get the display settings' }, put: operation, patch: operation, delete: operation } });

    expect(api.resources).toMatchObject([{ kind: 'object', title: 'Display settings', recordAddress: null, recordAt: [], identifier: { recognized: false, reason: 'single-object' } }]);
    expect(Object.keys(api.resources[0].operations).sort()).toEqual(['delete', 'read', 'replace', 'update']);
    expect(api.unassigned).toEqual([]);
  });

  it('belongs to the record whose address it extends [spec: resources/single-object]', () => {
    const api = readPaths({ '/people': { get: listOf(person) }, '/people/{id}': { get: answers(person) }, '/people/{id}/access/settings': { get: settings } });

    expect(resourceAt(api, '/people/{id}/access/settings')).toMatchObject({ kind: 'object', title: 'Access settings', parent: { id: '/people' }, missingParameters: [] });
  });

  it('with a value in its address belongs to nothing that lists the value', () => {
    const api = readPaths({ '/files/{path}/{version}': { get: settings }, '/files/{path}': { get: settings }, '/files': { get: settings } });

    expect(resourceAt(api, '/files/{path}')).toMatchObject({ kind: 'object', parent: null, missingParameters: ['path'] });
    expect(resourceAt(api, '/files/{path}/{version}')).toMatchObject({ kind: 'object', parent: { id: '/files/{path}' }, missingParameters: ['path', 'version'] });
  });

  it.each([
    ['changes it, when it sends its fields', { post: sends({ theme: text }) }, 'update'],
    ['creates it, when PUT changes it', { post: sends({ theme: text }), put: operation }, 'create'],
    ['creates it, when it can be deleted and is sent something else', { post: sends({ plan: text }), delete: operation }, 'create'],
    ['is left out, when it is sent something else', { post: sends({ query: text, theme: text, a: text, b: text }) }, undefined],
  ])('is posted to, which %s [spec: resources/post-to-a-single-object]', (_, methods, role) => {
    const api = readPaths({ '/settings': { get: settings, ...methods } });
    const [resource] = api.resources;

    expect(Object.entries(resource.operations).find(([, { method }]) => method === 'POST')?.[0]).toBe(role);
    expect(reasonsOf(api)).toEqual(role ? {} : { 'POST /settings': 'posts-to-a-record' });
  });

  it.each([
    ['Get the tax settings for an account', 'Tax settings'],
    ['Retrieve a balance.', 'Shop balance'],
    ['<p>Retrieves the current policy details</p>', 'Shop policy'],
    ['Returns everything that is known about the shop, its owners, and their orders', 'Shop overview'],
    [undefined, 'Shop overview'],
  ])('is named by what it is: %s', (summary, title) => {
    expect(readPaths({ '/v1/shop/overview': { get: { ...settings, summary } } }).resources[0].title).toBe(title);
  });

  it.each([
    ['/v1/shop/v2', 'Shop v2'],
    ['/points/{x},{y}/forecast', 'Points forecast'],
    ['/points/{x},{y}', 'Points'],
  ])('is named by the words of its address %s', (path, title) => {
    expect(readPaths({ [path]: { get: settings } }).resources[0].title).toBe(title);
  });
});

describe('addresses', () => {
  it('keep resources of one name apart [spec: resources/same-name-different-address]', () => {
    const named = (document: string, name: string) =>
      readText(document).resources.filter((resource) => resource.name === name).map((resource) => resource.id);

    expect(named(cloudflare, 'custom_ns')).toEqual(['/accounts/{account_id}/custom_ns', '/zones/{zone_id}/custom_ns', '/tenants/{tenant_id}/custom_ns']);
    expect(named(twilio, 'Recordings')).toEqual([
      '/2010-04-01/Accounts/{AccountSid}/Recordings.json',
      '/2010-04-01/Accounts/{AccountSid}/Calls/{CallSid}/Recordings.json',
      '/2010-04-01/Accounts/{AccountSid}/Conferences/{ConferenceSid}/Recordings.json',
    ]);
  });

  it('put a collection under the record it goes through [spec: resources/records-under-a-record]', () => {
    const api = readPaths({
      '/people': { get: listOf(person) },
      '/people/{id}': { get: answers(person) },
      '/people/{personId}/settings/pets': { get: listOf(person) },
      '/people/{personId}/groups/{groupId}/roles': { get: listOf(person) },
    });
    const parent = resourceAt(api, '/people');
    const pets = resourceAt(api, '/people/{personId}/settings/pets');

    expect(parent.children[0]).toBe(pets);
    expect(pets.parent).toBe(parent);
    expect(pets.missingParameters).toEqual([]);
    const roles = resourceAt(api, '/people/{personId}/groups/{groupId}/roles');
    expect(roles).toMatchObject({ parent: { id: '/people' }, missingParameters: ['groupId'] });
  });

  it('name the values that no list gives [spec: resources/values-the-address-needs]', () => {
    const api = readPaths({
      '/repos/{owner}/{repo}/issues': { get: listOf(person) },
      '/repos/{owner}/{repo}/issues/{id}/comments': { get: listOf(person) },
    });

    expect(resourceAt(api, '/repos/{owner}/{repo}/issues').missingParameters).toEqual(['owner', 'repo']);
    expect(resourceAt(api, '/repos/{owner}/{repo}/issues/{id}/comments').missingParameters).toEqual(['owner', 'repo']);
  });

  it('give a list under the only record of a filter its own place', () => {
    const wrapped = envelope({ zones: people });
    const api = readPaths({ '/zones': { get: wrapped }, '/zones/{type}': { delete: operation, get: wrapped } });

    expect(resourceAt(api, '/zones/{type}')).toMatchObject({ kind: 'records', parent: { id: '/zones' }, operations: { list: { path: '/zones/{type}' } } });
    expect(reasonsOf(api)).toEqual({ 'DELETE /zones/{type}': 'acts-on-whole-collection' });
  });

  it('do not depend on a format, a query, or a closing slash', () => {
    const api = readPaths({
      '/people/': { get: listOf(person) },
      '/people/{id}.json': { get: answers(person) },
      '/people?archived=true': { post: operation },
    });

    expect(Object.keys(resourceAt(api, '/people/').operations)).toEqual(['list', 'read', 'create']);
  });
});

describe('identifiers', () => {
  const identify = (path: string, parameter: object & { name: string }, properties: object) => {
    const record = { type: 'object', properties };
    return resourceAt(readPaths({ [path]: { get: listOf(record) }, [`${path}/{${parameter.name}}`]: { parameters: [parameter], get: answers(record) } }), path).identifier;
  };
  const number = { type: 'integer' };

  it.each([
    ['its own name', '/users', at('user_name'), { id: number, userName: text }, ['userName']],
    ['the resource and the field', '/pull-requests', at('pull_request_number'), { id: number, number }, ['number']],
    ['the last word of the resource and the field', '/pull-requests', at('requestId'), { id: number }, ['id']],
    ['the resource and the field, run together', '/variables', at('variablename'), { name: text }, ['name']],
    ['the field without the resource', '/buckets', at('name'), { bucketName: text }, ['bucketName']],
    ['the whole name before a part of it', '/users', at('userId'), { id: number, userId: number }, ['userId']],
    ['the resource alone', '/customers', at('customer'), { id: text }, ['id']],
    ['the word identifier', '/zones', at('zone_identifier'), { id: text }, ['id']],
    ['a name in the metadata of the record', '/pods', at('name'), { metadata: { type: 'object', properties: { uid: text, name: text } } }, ['metadata', 'name']],
    ['the resource alone, when the types are not known', '/customers', at('customer', {}), { id: number }, ['id']],
    ['a name written in capitals', '/domains', at('DNSName'), { dns_name: text }, ['dns_name']],
  ])('match %s [spec: resources/identifier-from-the-address]', (_, path, parameter, properties, field) => {
    expect(identify(path, parameter, properties)).toEqual({ recognized: true, at: field, parameter: parameter.name });
  });

  it.each([
    ['another name', '/users', at('username'), { id: number, login: text }],
    ['the resource alone, of another type', '/orgs', at('org'), { id: number, name: text }],
    ['another thing', '/members', at('userId'), { id: number }],
    ['a field that holds an object', '/repos', at('owner'), { owner: person }],
    ['a linked-data keyword', '/products', at('productId'), { '@id': text }],
  ])('do not match %s [spec: resources/identifier-is-not-guessed]', (_, path, parameter, properties) => {
    expect(identify(path, parameter, properties)).toEqual({
      recognized: false,
      reason: 'no-matching-field',
      message: `No field of the record matches the address parameter "${parameter.name}".`,
      parameter: parameter.name,
    });
  });

  it('come from the address of the record before that of a child', () => {
    const api = readPaths({
      '/people/{personName}/pets': { get: listOf(person) },
      '/people': { get: listOf(person) },
      '/people/{id}': { parameters: [{ name: 'id', in: 'query', schema: {} }, at('id')], get: answers(person) },
    });

    expect(resourceAt(api, '/people').identifier).toEqual({ recognized: true, at: ['id'], parameter: 'id' });
  });

  it('need an address for one record [spec: resources/identifier-is-not-guessed]', () => {
    const api = readPaths({
      '/people': { get: listOf(person) },
      '/zones': { get: listOf(person) },
      '/zones/{id}': { get: listOf(person) },
      '/teams': { get: listOf(person) },
      '/teams/{id}/{part}': { get: answers(person) },
    });

    for (const id of ['/people', '/zones', '/teams']) {
      expect(resourceAt(api, id).identifier).toMatchObject({ recognized: false, reason: 'no-record-address' });
    }
  });

  it('are taken from the address of a child when only that goes through a record', () => {
    const api = readPaths({ '/people': { get: listOf(person) }, '/people/{personId}/pets': { get: listOf(person) } });

    expect(resourceAt(api, '/people').identifier).toEqual({ recognized: true, at: ['id'], parameter: 'personId' });
  });

  it.each(Object.entries({ cloudflare, gitea, kubernetes, petstore, twilio }))('of %s are fields of their records', (_, document) => {
    for (const { schema, identifier } of readText(document).resources) {
      if (!identifier.recognized) continue;
      expect(identifier.at.reduce<any>((node, field) => node?.properties?.[field], schema)).toBeDefined();
    }
  });
});

describe('paging', () => {
  it.each([
    ['page', ['page', 'pageNumber', 'page_no', 'PageNum', 'page-index', 'currentPage']],
    ['offset', ['offset', 'skip', 'page[offset]']],
    ['cursor', ['cursor', 'page[cursor]', 'page_token', 'NextToken', 'continuationToken', 'continue', 'after', 'page[after]', 'starting_after']],
  ])('knows the names of %s parameters', (style, names) => {
    for (const parameter of names) {
      for (const sizeParameter of ['PageSize', 'per_page', 'limit', 'page[limit]', 'size', 'maxResults', 'max-items']) {
        const parameters = [sizeParameter, parameter].map((name) => ({ name, in: 'query', schema: {} }));
        const api = readPaths({ '/people': { get: listOf(person, { parameters }) } });
        expect(resourceAt(api, '/people').pagination).toEqual({ style, parameter, sizeParameter });
      }
    }
  });

  it('knows the names of totals and next cursors', () => {
    const parameters = [{ name: 'cursor', in: 'query', schema: {} }];
    const paging = (total: string, next: string) =>
      resourceAt(readPaths({ '/people': { get: { ...envelope({ data: people, [total]: {}, [next]: {} }), parameters } } }), '/people').pagination;

    for (const total of ['total', 'total_count', 'totalItems', 'totalElements', 'totalResults']) expect(paging(total, 'x')).toMatchObject({ totalAt: [total] });
    for (const next of ['next_cursor', 'nextPageToken', 'NextToken', 'continuationToken', 'continue', 'endCursor']) expect(paging('x', next)).toMatchObject({ nextAt: [next] });
  });

  const total = { type: 'integer' };
  it.each([
    ['page', ['page', 'per_page'], { data: people, total }, { style: 'page', parameter: 'page', sizeParameter: 'per_page', totalAt: ['total'] }],
    ['offset', ['offset', 'limit'], { data: people, meta: { type: 'object', properties: { totalCount: total } } }, { style: 'offset', parameter: 'offset', sizeParameter: 'limit', totalAt: ['meta', 'totalCount'] }],
    ['cursor under its own name', ['cursor'], { data: people, result_info: { type: 'object', properties: { cursor: { type: 'string' } } } }, { style: 'cursor', parameter: 'cursor', nextAt: ['result_info', 'cursor'] }],
    ['cursor', ['pageToken', 'pageSize'], { data: people, nextPageToken: { type: 'string' } }, { style: 'cursor', parameter: 'pageToken', sizeParameter: 'pageSize', nextAt: ['nextPageToken'] }],
    ['bracketed', ['page[number]', 'page[size]'], { data: people }, { style: 'page', parameter: 'page[number]', sizeParameter: 'page[size]' }],
    ['no', ['limit'], { data: people }, { style: 'none', sizeParameter: 'limit' }],
  ])('%s paging is read from the document [spec: resources/paging-from-the-document]', (_, names, properties, pagination) => {
    const parameters = [{ name: 'page', in: 'header', schema: {} }, ...names.map((name) => ({ name, in: 'query', schema: {} }))];
    const api = readPaths({ '/people': { get: { ...envelope(properties), parameters } } });

    expect(resourceAt(api, '/people').pagination).toEqual(pagination);
  });
});
