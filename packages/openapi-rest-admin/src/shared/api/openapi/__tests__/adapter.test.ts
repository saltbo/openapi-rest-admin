import { describe, expect, it } from 'vitest';
import type { Adapter } from '../../../../../adapter.d.ts';
import petstoreAdapter from '../../../../../../../example/adapters/petstore3.json';
import { AdapterError, type ApiDescription, describeApi, readDocumentObject } from '..';
import petstore from './fixtures/petstore3.json';
import { answers, at, fieldNames, listOf, person, readPaths, reasonsOf, resourceAt } from './sampleApi';

const done = { responses: { 204: { description: 'Done' } } };
const text = { type: 'string' };
const query = (name: string) => ({ name, in: 'query', schema: text });
const people = { type: 'array', items: person };
const envelope = (properties: object, extra: object = {}) => ({ ...answers({ type: 'object', properties }), ...extra });
const signatures = (operations: object) =>
  Object.fromEntries(Object.entries(operations).map(([role, { method, path }]) => [role, `${method} ${path}`]));

const paths = {
  '/people': { get: listOf(person, { parameters: [query('state'), query('from')] }), post: done },
  '/people/{id}': { parameters: [at('id')], get: answers(person), post: done, delete: done },
  '/people/{id}/invitation': { parameters: [at('id')], post: { ...done, summary: 'Invite', parameters: [query('note')] } },
  '/groups': { get: listOf(person, { parameters: [query('state')] }) },
  '/groups/{id}': { get: answers(person), post: done },
};
const adapted = (adapter: Omit<Adapter, 'version'>, document: object = paths) => readPaths(document, {}, { version: 1, ...adapter });
const unused = ({ unusedRules }: ApiDescription) => Object.fromEntries(unusedRules.map(({ at: place, message }) => [place, message]));
const mistakes = (read: () => unknown) => {
  try {
    read();
  } catch (error) {
    if (error instanceof AdapterError) return Object.fromEntries(error.problems.map(({ at: place, message }) => [place, message]));
    throw error;
  }
  throw new Error('The adapter was accepted');
};

describe('an adapter', () => {
  it('says which credentials the API takes [spec: adapters/credentials-of-the-api]', () => {
    const securitySchemes = { key: { type: 'apiKey', in: 'header', name: 'Authorization' }, old: { type: 'apiKey', in: 'query', name: 'token' }, basic: { type: 'http', scheme: 'basic' } };
    const inside = { 'x-admin-version': 1, 'x-admin-securitySchemes': { basic: null } };
    const { securitySchemes: known } = readPaths(paths, { components: { securitySchemes }, ...inside }, {
      version: 1,
      securitySchemes: { key: { type: 'http', scheme: 'bearer', description: 'A token' }, old: null, more: { type: 'apiKey', in: 'header', name: 'X-More' } },
    });

    expect(known).toEqual({ key: { type: 'bearer', description: 'A token' }, more: { type: 'apiKey', in: 'header', parameter: 'X-More', description: undefined } });
  });


  it('gives Petstore 3 its pets, in the document and apart from it [spec: adapters/in-the-document-or-apart]', () => {
    const { resources: rules, version } = petstoreAdapter;
    const apart = describeApi(readDocumentObject(petstore), null, petstoreAdapter);
    const inside = describeApi(readDocumentObject({ ...petstore, 'x-admin-version': version, 'x-admin-resources': rules }), null);

    expect(JSON.stringify(inside.resources)).toBe(JSON.stringify(apart.resources));
    expect(inside.unassigned).toEqual(apart.unassigned);
    const pets = resourceAt(inside, '/pet');
    expect(inside.resources.map(({ id }) => id)).toEqual(['/pet', '/store/inventory', '/store/order', '/user']);
    expect(signatures(pets.operations)).toEqual({
      list: 'GET /pet/findByStatus',
      create: 'POST /pet',
      read: 'GET /pet/{petId}',
      replace: 'PUT /pet',
      delete: 'DELETE /pet/{petId}',
    });
    expect(pets.identifier).toEqual({ recognized: true, at: ['id'], parameter: 'petId' });
    expect(pets.query.list).toEqual({ status: 'available' });
  });

  it('is read from a document of version 2.0', () => {
    const document = {
      swagger: '2.0',
      info: { title: 'Sample', version: '1' },
      paths: { '/people': { get: { responses: { 200: { description: 'OK', schema: people } } } } },
      'x-admin-version': 1,
      'x-admin-resources': { '/people': { fields: { hide: ['name'] } } },
    };

    expect(fieldNames(resourceAt(describeApi(readDocumentObject(document), null), '/people'))).toEqual(['id']);
  });

  it('wins over the document, setting by setting [spec: adapters/apart-wins-over-the-document]', () => {
    const inDocument = {
      'x-admin-version': 1,
      'x-admin-defaults': { postToRecord: 'replace', query: { state: 'open' } },
      'x-admin-resources': {
        '/people': {
          fields: { order: ['name'], hide: ['id'] },
          operations: { create: null, list: { query: { state: 'all' } } },
          actions: { invite: { operation: 'POST /people/{id}/invitation' } },
        },
        '/groups': { hidden: 'It repeats the groups.' },
      },
    };
    const api = readPaths(paths, inDocument, {
      version: 1,
      defaults: { postToRecord: 'update' },
      resources: { '/people': { fields: { hide: [] }, operations: { list: { query: { state: 'closed' } } } }, '/groups': { hidden: false } },
    });

    const listed = resourceAt(api, '/people');
    expect(fieldNames(listed)).toEqual(['name', 'id']);
    expect(Object.keys(listed.operations).sort()).toEqual(['delete', 'list', 'read', 'update']);
    expect(listed.query.list).toEqual({ state: 'closed' });
    expect(listed.actions.map((action) => action.name)).toEqual(['invite']);
    expect(resourceAt(api, '/groups').query.list).toEqual({ state: 'open' });
  });
});

describe('a rule for every resource', () => {
  it.each(['update', 'replace'] as const)('can say that POST on a record does its %s [spec: adapters/one-rule-for-every-resource]', (postToRecord) => {
    const api = adapted({ defaults: { postToRecord } });

    for (const id of ['/people', '/groups']) {
      expect(resourceAt(api, id).operations[postToRecord]).toMatchObject({ method: 'POST', path: `${id}/{id}` });
    }
  });

  it('leaves a change to the method that the conventions give it', () => {
    const api = adapted(
      { defaults: { postToRecord: 'update' } },
      { ...paths, '/teams': { get: listOf(person) }, '/teams/{id}': { get: answers(person), post: done, patch: done } },
    );

    expect(resourceAt(api, '/teams').operations.update?.method).toBe('PATCH');
    expect(reasonsOf(api)).toMatchObject({ 'POST /teams/{id}': 'address-already-taken' });
  });

  it('holds where it fits, and gives way to the rule of one resource [spec: adapters/resource-wins-over-the-whole]', () => {
    const list = envelope({ owners: people, guests: people, total: { type: 'integer' } }, { parameters: [query('from')] });
    const api = adapted(
      {
        defaults: {
          listAt: 'owners',
          identifier: 'name',
          pagination: { style: 'offset', parameter: 'from', totalAt: 'total' },
          fields: { order: ['name', 'size'], hide: ['age'] },
        },
        resources: { '/b': { listAt: ['guests'], identifier: 'id', pagination: { style: 'none' }, fields: { order: ['id'] } } },
      },
      {
        '/a': { get: list },
        '/b': { get: list },
        '/c': { get: listOf({ type: 'object', properties: { id: text, age: text, size: text } }) },
      },
    );

    expect(resourceAt(api, '/a')).toMatchObject({ listAt: ['owners'], identifier: { at: ['name'] }, pagination: { style: 'offset', parameter: 'from', totalAt: ['total'] } });
    expect(fieldNames(resourceAt(api, '/a'))).toEqual(['name', 'id']);
    expect(resourceAt(api, '/b')).toMatchObject({ listAt: ['guests'], identifier: { at: ['id'] }, pagination: { style: 'none' } });
    expect(fieldNames(resourceAt(api, '/b'))).toEqual(['id', 'name']);
    expect(resourceAt(api, '/c')).toMatchObject({ listAt: [], identifier: { recognized: false }, pagination: { style: 'none' } });
    expect(fieldNames(resourceAt(api, '/c'))).toEqual(['size', 'id']);
  });

  it('gives a query value to each operation that takes it', () => {
    const { query: values, actions } = resourceAt(
      adapted({
        defaults: { query: { state: 'open', note: 'hello' } },
        resources: { '/people': { actions: { invite: { operation: 'POST /people/{id}/invitation' } } } },
      }),
      '/people',
    );

    expect(values).toEqual({ list: { state: 'open' }, create: {}, read: {}, delete: {} });
    expect(actions[0].query).toEqual({ note: 'hello' });
  });
});

describe('a rule for one resource', () => {
  const odd = {
    '/search/people': {
      get: envelope({ hits: { type: 'object', properties: { found: people, count: { type: 'integer' }, next: text } } }, { parameters: [query('from'), query('max')] }),
    },
    '/lookup/{key}': { get: envelope({ answer: person }) },
    '/removals/{person}': { delete: done },
    '/people/{id}/pets': { get: listOf(person) },
  };

  it('corrects what was not recognized [spec: adapters/corrected-resource]', () => {
    const api = adapted(
      {
        resources: {
          '/people': {
            operations: { list: 'GET /search/people', read: 'GET /lookup/{key}', delete: 'DELETE /removals/{person}' },
            identifier: ['name'],
            listAt: ['hits', 'found'],
            recordAt: 'answer',
            pagination: { style: 'cursor', parameter: 'from', sizeParameter: 'max', totalAt: ['hits', 'count'], nextAt: ['hits', 'next'] },
          },
        },
      },
      odd,
    );
    const resource = resourceAt(api, '/people');

    expect(resource).toMatchObject({
      name: 'people',
      recordAddress: '/people/{key}',
      identifier: { recognized: true, at: ['name'], parameter: 'key' },
      listAt: ['hits', 'found'],
      recordAt: ['answer'],
      pagination: { style: 'cursor', parameter: 'from', sizeParameter: 'max', totalAt: ['hits', 'count'], nextAt: ['hits', 'next'] },
    });
    expect(resource.children.map((child) => child.id)).toEqual(['/people/{id}/pets']);
    expect(api.unassigned).toEqual([]);
  });

  it('finds the identifier in the address of an operation it names', () => {
    const { '/people/{id}/pets': _, ...document } = odd;
    const api = adapted({ resources: { '/people': { operations: { list: 'GET /search/people', delete: 'DELETE /removals/{person}' }, listAt: ['hits', 'found'] } } }, document);

    expect(resourceAt(api, '/people').identifier).toEqual({ recognized: true, at: ['id'], parameter: 'person' });
    expect(resourceAt(api, '/people').recordAddress).toBeNull();
  });

  it('gives values to a request [spec: adapters/values-sent-with-a-request]', () => {
    const api = adapted({
      defaults: { query: { state: 'open' } },
      resources: { '/people': { operations: { list: { query: { state: 'all', from: 3 } } } } },
    });

    expect(resourceAt(api, '/people').query.list).toEqual({ state: 'all', from: 3 });
    expect(resourceAt(api, '/groups').query.list).toEqual({ state: 'open' });
  });

  it('orders and hides fields [spec: adapters/fields-in-order]', () => {
    const record = { type: 'object', required: ['id', 'secret'], properties: { id: { ...text, 'x-order': 9 }, secret: text, name: text, note: text } };
    const resource = resourceAt(adapted({ resources: { '/people': { fields: { order: ['note', 'id'], hide: ['secret'] } } } }, { '/people': { get: listOf(record) } }), '/people');

    expect(fieldNames(resource)).toEqual(['note', 'id', 'name']);
    expect(resource.schema.required).toEqual(['id']);
    expect(Object.entries(resource.schema.properties!).map(([name, schema]) => [name, (schema as Record<string, unknown>)['x-order']])).toEqual([['note', 0], ['id', 1], ['name', 2]]);
  });

  it('renames an action that the conventions give, or leaves it out [spec: adapters/actions-of-the-conventions]', () => {
    const words = { ...paths, '/groups/{id}/archive': { post: done }, '/groups/{id}/purge': { post: done }, '/groups/{id}/close': { post: done } };
    const api = adapted({ resources: { '/groups': { actions: { archive: { title: 'Put away' }, purge: null, end: { operation: 'POST /groups/{id}/close', title: 'End' } } } } }, words);

    expect(resourceAt(api, '/groups').actions.map(({ name, title }) => [name, title])).toEqual([
      ['archive', 'Put away'],
      ['end', 'End'],
      ['post', 'Groups'],
    ]);
    expect(reasonsOf(api)).toMatchObject({ 'POST /groups/{id}/purge': 'left-out' });
    expect(unused(adapted({ resources: { '/groups': { actions: { merge: null } } } }, words))).toEqual({
      'adapter#/resources/~1groups/actions/merge': 'By the conventions this resource has no action "merge". Name one in "operation".',
    });
  });

  it('says whether an action reaches everything [spec: adapters/action-reaches-all]', () => {
    const wholes = { ...paths, '/groups': { ...paths['/groups'], delete: { ...done, summary: 'Delete the groups named' } }, '/groups/clear': { post: done } };
    const said = { 'DELETE /groups': { reachesAll: false }, clear: { reachesAll: true } };
    const named = resourceAt(adapted({}, wholes), '/groups').actions.filter(({ onRecord }) => !onRecord);
    const [first] = named;
    const api = adapted({ resources: { '/groups': { actions: { [first.name]: said['DELETE /groups'], clear: said.clear } } } }, wholes);

    expect(named.map(({ reachesAll }) => Boolean(reachesAll))).toEqual([true, false]);
    expect(resourceAt(api, '/groups').actions.filter(({ onRecord }) => !onRecord).map(({ reachesAll }) => Boolean(reachesAll))).toEqual([false, true]);
  });

  it('hides the resource [spec: adapters/hidden-resource]', () => {
    const api = adapted({ resources: { '/people': { hidden: 'It repeats the groups.', actions: { invite: { operation: 'POST /people/{id}/invitation' } } } } });

    expect(api.resources.map((resource) => resource.id)).toEqual(['/groups']);
    expect(reasonsOf(api)).toEqual({
      'GET /people': 'left-out',
      'POST /people': 'left-out',
      'GET /people/{id}': 'left-out',
      'POST /people/{id}': 'left-out',
      'DELETE /people/{id}': 'left-out',
      'POST /people/{id}/invitation': 'left-out',
    });
  });

  it('names actions [spec: adapters/actions]', () => {
    const api = adapted({
      resources: {
        '/people': {
          actions: { invite: { operation: 'POST /people/{id}/invitation', query: { note: 'hello' } }, touch: { operation: 'POST /people/{id}', title: 'Touch' } },
        },
        '/groups': { actions: { invite: { operation: 'POST /people' } } },
      },
    });

    expect(resourceAt(api, '/people').actions).toMatchObject([
      { name: 'invite', title: 'Invite', operation: { path: '/people/{id}/invitation' }, query: { note: 'hello' }, onRecord: true },
      { name: 'touch', title: 'Touch', onRecord: true },
    ]);
    expect(resourceAt(api, '/groups').actions).toMatchObject([{ title: 'Invite', onRecord: false }, { operation: { method: 'POST', path: '/groups/{id}' }, onRecord: true }]);
    expect(api.unassigned).toEqual([]);
  });

  it('keeps the resource in its place among the others', () => {
    const api = adapted({ resources: { '/groups': { fields: { hide: ['name'] } } } });

    expect(api.resources.map((resource) => resource.id)).toEqual(['/people', '/groups']);
  });

  it('gives it a title [spec: adapters/title-of-a-resource]', () => {
    expect(resourceAt(adapted({ resources: { '/people': { title: 'Staff' } } }), '/people').title).toBe('Staff');
  });

  it('puts the resources it names before the others [spec: adapters/what-comes-first]', () => {
    const nested = { ...paths, '/groups/{id}/notes': { get: listOf(person) } };
    const api = adapted({ first: ['/groups'] }, nested);

    expect(api.resources.map(({ id, comesFirst }) => [id, comesFirst])).toEqual([['/groups', true], ['/people', undefined], ['/groups/{id}/notes', undefined]]);
    expect(unused(adapted({ first: ['/groups/{id}/notes', '/nowhere'] }, nested))).toEqual({
      'adapter#/first/0': 'This resource is found inside "/groups", so it has no place of its own.',
      'adapter#/first/1': 'The admin has no resource at "/nowhere".',
    });
  });

  it('leaves out addresses by their form [spec: adapters/addresses-left-out]', () => {
    const watched = { ...paths, '/watch/people': { get: listOf(person) }, '/watch/groups/{id}': { get: answers(person) } };
    const api = adapted({ leaveOut: { '/watch/*': 'It never ends.' } }, watched);

    expect(api.resources.map(({ id }) => id)).toEqual(['/people', '/groups']);
    expect(reasonsOf(api)).toMatchObject({ 'GET /watch/people': 'left-out', 'GET /watch/groups/{id}': 'left-out' });
    expect(api.unassigned.map(({ message }) => message)).toEqual(['It never ends.', 'It never ends.']);
    expect(unused(adapted({ leaveOut: { '*/watched': 'It never ends.' } }, watched))).toEqual({ 'adapter#/leaveOut/*~1watched': 'The document has no address that fits "*/watched".' });
  });

  it('takes the list away, so that its records are opened by their identifier [spec: adapters/resource-without-a-list]', () => {
    const resource = resourceAt(adapted({ resources: { '/people': { operations: { list: null } } } }), '/people');

    expect(resource).toMatchObject({ kind: 'records', operations: { read: { path: '/people/{id}' } } });
    expect(resource.operations.list).toBeUndefined();
  });

  it('makes a single object of an operation that reads one [spec: adapters/resource-without-a-list]', () => {
    const document = { ...paths, '/account/current': { get: envelope({ theme: text, account: person }) }, '/account/save': { put: done } };
    const rules = { operations: { list: null, read: 'GET /account/current', replace: 'PUT /account/save' }, recordAt: 'account' };
    const api = adapted({ resources: { '/account': rules } }, document);

    expect(resourceAt(api, '/account')).toMatchObject({ kind: 'object', recordAt: ['account'], operations: { read: { path: '/account/current' }, replace: { path: '/account/save' } } });
    expect(fieldNames(resourceAt(api, '/account'))).toEqual(['id', 'name']);
    expect(unused(adapted({ resources: { '/account': { ...rules, listAt: 'account' } } }, document))).toEqual({ 'adapter#/resources/~1account/listAt': 'This resource has no list.' });
  });

  it('starts an action with an operation that an object keeps [spec: adapters/actions]', () => {
    const scale = '/people/{id}/scale';
    const api = adapted({ resources: { '/people': { actions: { scale: { operation: `PUT ${scale}`, title: 'Scale' } } } } }, { ...paths, [scale]: { get: envelope({ size: text }), put: done } });

    expect(resourceAt(api, '/people').actions.map(({ name }) => name)).toContain('scale');
    expect(resourceAt(api, scale)).toMatchObject({ kind: 'object', parent: { id: '/people' }, operations: { replace: { method: 'PUT' } } });
  });

  it('gives a title without changing what kind of resource it is [spec: adapters/title-keeps-the-kind]', () => {
    const document = { '/things': { get: envelope({ theme: text }), patch: done }, '/things/{id}': { get: answers(person) } };
    const kindsOf = (rules: Omit<Adapter, 'version'>) => adapted(rules, document).resources.map(({ id, kind }) => [id, kind]);
    const named = { resources: { '/things': { title: 'Everything', fields: { order: ['theme'] } } } };

    expect(kindsOf(named)).toEqual(kindsOf({}));
    expect(resourceAt(adapted(named, document), '/things')).toMatchObject({ kind: 'object', title: 'Everything', operations: { read: { path: '/things' } } });
  });

  it('makes no resource of what an action reads', () => {
    const api = adapted({ resources: { '/people': { actions: { export: { operation: 'GET /people/{id}/export' } } } } }, { ...paths, '/people/{id}/export': { get: envelope({ size: text }) } });

    expect(api.resources.map(({ id }) => id)).not.toContain('/people/{id}/export');
  });

  it('has no use for an identifier of a single object [spec: adapters/rule-that-finds-nothing]', () => {
    const rules = { resources: { '/settings': { identifier: 'theme' } } };

    expect(Object.keys(unused(adapted(rules, { '/settings': { get: envelope({ theme: text }) } })))).toEqual(['adapter#/resources/~1settings/identifier']);
  });

  it('gives headers to operations, and leaves credentials to each person [spec: adapters/headers-an-operation-needs]', () => {
    const inside = { 'x-admin-version': 1, 'x-admin-headers': { '/people*': { 'X-Trial': 'a', 'X-Region': 'eu' } } };
    const securitySchemes = { key: { type: 'apiKey', in: 'header', name: 'X-Shop' } };
    const { operations } = readPaths(paths, inside, { version: 1, headers: { '/people/{id}': { 'X-Trial': 'b' } } });

    expect(Object.fromEntries(operations.map(({ path, headers }) => [path, headers]))).toEqual({
      '/people': { 'X-Trial': 'a', 'X-Region': 'eu' },
      '/people/{id}': { 'X-Trial': 'b', 'X-Region': 'eu' },
      '/people/{id}/invitation': { 'X-Trial': 'a', 'X-Region': 'eu' },
      '/groups': undefined,
      '/groups/{id}': undefined,
    });
    expect(unused(adapted({ headers: { '/none': { 'X-Trial': 'a' } } }))).toEqual({ 'adapter#/headers/~1none': 'The document has no address that fits "/none".' });
    const names = ['Authorization', 'Cookie', 'X-Api-Key', 'x-shop', 'X-Access-Token', 'X-Auth', 'Accept'];
    const given = Object.fromEntries(names.map((name) => [name, 'x']));
    expect(Object.keys(mistakes(() => readPaths(paths, { components: { securitySchemes } }, { version: 1, headers: { '*': given } })))).toEqual(names.map((name) => `adapter#/headers/*/${name}`));
  });

  it('finds the list in an envelope that the document leaves out [spec: adapters/corrected-resource]', () => {
    const api = adapted({ defaults: { listAt: 'data' }, resources: { '/people': { listAt: 'staff' } } }, { '/people': { get: listOf(person) }, '/groups': { get: listOf(person) }, '/teams': { get: envelope({ data: people }) } });

    expect(api.resources.map(({ id, listAt }) => [id, listAt])).toEqual([['/people', ['staff']], ['/groups', []], ['/teams', ['data']]]);
    expect(fieldNames(resourceAt(api, '/people'))).toEqual(['id', 'name']);
    expect(unused(api)).toEqual({});
  });

  it('takes an operation away', () => {
    const api = adapted({ resources: { '/people': { operations: { read: null } } } });

    expect(resourceAt(api, '/people').recordAddress).toBeNull();
    expect(reasonsOf(api)).toMatchObject({ 'GET /people/{id}': 'left-out' });
  });
});

describe('a rule that finds nothing', () => {
  it('is skipped with its place, and the others hold [spec: adapters/rule-that-finds-nothing]', () => {
    const api = adapted({
      defaults: { listAt: 'data', query: { limit: 3 }, fields: { hide: ['name', 'size'] } },
      leaveOut: { '/logs/*': 'They are files.' },
      resources: {
        '/persons': { hidden: 'It repeats the groups.' },
        '/runners': { title: 'Runners', operations: { read: null }, actions: { register: { title: 'Register' } } },
        '/groups': {
          title: 'Teams',
          operations: { read: 'GET /groups/{groupId}', create: { query: {} }, list: { query: { state: 'open', states: 'x' } }, delete: 'DELETE /group' },
          identifier: ['meta', 'id'],
          pagination: { style: 'page', parameter: 'page' },
          fields: { order: ['nmae', 'id'] },
        },
      },
    });

    expect(unused(api)).toEqual({
      'adapter#/resources/~1persons': 'The document has no operation at "/persons", so there is nothing to hide.',
      'adapter#/resources/~1runners': 'Nothing in the document reads "/runners". Name the operation that lists these records, or the one that reads one, in "operations".',
      'adapter#/resources/~1groups/operations/read': 'The document has no operation "GET /groups/{groupId}". At this address it has GET /groups/{id}, POST /groups/{id}.',
      'adapter#/resources/~1groups/operations/create': 'By the conventions this resource has no create operation. Name one in "operation".',
      'adapter#/resources/~1groups/operations/list/query/states': 'GET /groups has no query parameter "states".',
      'adapter#/resources/~1groups/operations/delete': 'The document has no operation "DELETE /group".',
      'adapter#/resources/~1groups/identifier': 'The record has no field "meta.id".',
      'adapter#/resources/~1groups/pagination': 'The list has no query parameter "page".',
      'adapter#/resources/~1groups/fields/order/0': 'The record has no field "nmae".',
      'adapter#/leaveOut/~1logs~1*': 'The document has no address that fits "/logs/*".',
      'adapter#/defaults/listAt': 'No resource of this document fits this rule.',
      'adapter#/defaults/query/limit': 'No resource of this document fits this rule.',
      'adapter#/defaults/fields/hide/1': 'No resource of this document fits this rule.',
    });
    expect(resourceAt(api, '/groups')).toMatchObject({ title: 'Teams', identifier: { at: ['id'] }, query: { list: { state: 'open' } }, operations: { read: { path: '/groups/{id}' } } });
    expect(api.unassigned).toEqual([]);
  });

  it('leaves what it names to the conventions', () => {
    const document = {
      ...paths,
      '/teams': { get: listOf(person) },
      '/reports': { get: envelope({ first: people, second: people, note: text }) },
      '/files': { get: { responses: { 200: { description: 'A file' } } } },
    };
    const api = adapted(
      {
        resources: {
          '/people': {
            operations: { read: 'GET /teams', delete: { operation: 'DELETE /people/7' } },
            actions: { invite: { operation: 'POST /people/{id}/invitation', query: { nte: 'x' } } },
          },
          '/groups': { recordAt: 'data' },
          '/reports': { listAt: 'note' },
          '/files': { recordAt: 'data' },
          '/nowhere': { operations: { list: 'GET /nowhere/all' }, actions: { join: { operation: 'POST /groups/{id}' }, start: { operation: 'POST /people' } } },
        },
      },
      document,
    );

    expect(unused(api)).toEqual({
      'adapter#/resources/~1people/operations/read': 'The address of GET /teams does not say which record to read.',
      'adapter#/resources/~1people/operations/delete/operation': 'The document has no operation "DELETE /people/7".',
      'adapter#/resources/~1people/actions/invite/query/nte': 'POST /people/{id}/invitation has no query parameter "nte".',
      'adapter#/resources/~1groups/recordAt': 'The response has nothing at "data".',
      'adapter#/resources/~1reports/listAt': 'The response has no list at "note".',
      'adapter#/resources/~1reports': 'The response holds "first", "second", and nothing says that it is the list of reports.',
      'adapter#/resources/~1files': 'The document does not describe a JSON response.',
      'adapter#/resources/~1nowhere/operations/list': 'The document has no operation "GET /nowhere/all".',
    });
    const covered = [...api.resources.flatMap(({ operations, actions }) => [...Object.values(operations), ...actions.map(({ operation }) => operation)]), ...api.unassigned.map(({ operation }) => operation)];
    expect(covered.map(({ method, path }) => `${method} ${path}`).sort()).toEqual(api.operations.map(({ method, path }) => `${method} ${path}`).sort());
  });

  it('in the places of a response is skipped with its place', () => {
    const list = envelope({ data: people }, { parameters: [query('page')] });
    const paging = { style: 'page', parameter: 'page' } as const;
    const resources = {
      '/a': { pagination: { ...paging, totalAt: ['meta', 'total'] }, recordAt: [] },
      '/b': { pagination: { ...paging, sizeParameter: 'size' }, listAt: [] },
      '/c': { pagination: { ...paging, style: 'cursor', nextAt: 'next' } as const },
    };

    expect(unused(adapted({ resources }, { '/a': { get: list }, '/b': { get: list }, '/c': { get: list } }))).toEqual({
      'adapter#/resources/~1a/pagination': 'The response has nothing at "meta.total".',
      'adapter#/resources/~1a/recordAt': 'The document does not describe what reading one record gives.',
      'adapter#/resources/~1b/pagination': 'The list has no query parameter "size".',
      'adapter#/resources/~1b/listAt': 'The response has no list at the top.',
      'adapter#/resources/~1c/pagination': 'The response has nothing at "next".',
    });
  });

  it('in the operation of an action or a list is said once, at the name [spec: adapters/rule-that-finds-nothing]', () => {
    const document = { '/pets': { get: answers(people) }, '/pets/{id}': { get: answers(person) } };
    const resources = { '/pets': { actions: { sell: { operation: 'POST /pets/{id}/sale' } } }, '/owners': { operations: { list: 'GET /owners/find' } } };

    expect(unused(adapted({ resources }, document))).toEqual({
      'adapter#/resources/~1pets/actions/sell/operation': 'The document has no operation "POST /pets/{id}/sale".',
      'adapter#/resources/~1owners/operations/list': 'The document has no operation "GET /owners/find".',
    });
  });
});

describe('a mistake', () => {
  it('that no document could make right is refused with its place [spec: adapters/mistake-says-where]', () => {
    const document = { ...paths, '/people/{id}/pets/{petId}': { get: answers(person), put: done } };
    const rules = {
      resources: {
        '/people/': { operations: { list: 'GET /people' } },
        '/people': { operations: { create: 'POST /people/{id}', replace: 'PUT /people/{id}/pets/{petId}' } },
        '/staff': { operations: { list: 'GET /groups/{id}', create: 'POST /groups' } },
        '/groups': { operations: { create: 'POST /people/{id}', list: 'GET /people' }, recordAt: 'data' },
      },
    };

    expect(mistakes(() => adapted(rules, document))).toEqual({
      'adapter#/resources/~1people': 'This is the same address as /people/.',
      'adapter#/resources/~1staff/operations/list': 'The address of GET /groups/{id} asks for "id", which /staff does not give.',
      'adapter#/resources/~1groups/operations/create': 'The address of POST /people/{id} asks for "id", which /groups does not give.',
      'adapter#/resources/~1groups/operations/list': 'GET /people is already named for another resource, and an operation belongs to one resource.',
    });
  });

  it.each(['list', 'read'])('that reads through an operation which may change something is refused, as its %s [spec: adapters/reading-changes-nothing]', (role) => {
    const paths = { '/people': { get: listOf(person), delete: listOf(person) }, '/people/{id}': { get: answers(person), delete: answers(person) } };
    const operation = role === 'list' ? 'DELETE /people' : 'DELETE /people/{id}';

    expect(() => readPaths(paths, {}, { version: 1, resources: { '/people': { operations: { [role]: operation } } } })).toThrow(`${operation} may change something`);
  });

  it('in the form of an adapter is refused with its place [spec: adapters/mistake-says-where]', () => {
    expect(
      mistakes(() =>
        readPaths(paths, { 'x-admin-version': 1, 'x-admin-resource': {}, 'x-admin-resources': { '/people': { hide: true } } }, {
          version: 1,
          defaults: { postToRecord: 'create' },
          resources: { people: {}, '/people': { operations: { list: 3, read: 'people' }, pagination: { style: 'page' }, identifier: [] } },
        }),
      ),
    ).toEqual({
      'document#/x-admin-resource': 'This name is not known here.',
      'document#/x-admin-resources/~1people/hide': 'This name is not known here.',
      'adapter#/defaults/postToRecord': 'This must be one of update, replace.',
      'adapter#/resources': 'The address "people" must start with "/".',
      'adapter#/resources/~1people/operations/list': 'This must be string or object or null.',
      'adapter#/resources/~1people/operations/read': 'This must be a method and an address, such as "GET /pets".',
      'adapter#/resources/~1people/pagination/parameter': 'This is missing.',
      'adapter#/resources/~1people/identifier': 'This must NOT have fewer than 1 items.',
    });
  });

  it('in the version is refused with the version that is expected [spec: adapters/other-version-is-refused]', () => {
    expect(mistakes(() => readPaths(paths, {}, { version: 2 }))).toEqual({ 'adapter#/version': 'This must be 1.' });
    expect(mistakes(() => readPaths(paths, { 'x-admin-defaults': {} }))).toEqual({ 'document#/x-admin-version': 'This is missing.' });
    expect(() => readPaths(paths, {}, { version: 2 })).toThrow('The adapter has mistakes:\nadapter#/version: This must be 1.');
  });
});
