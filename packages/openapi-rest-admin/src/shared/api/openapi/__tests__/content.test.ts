import { describe, expect, it } from 'vitest';
import { answers, listOf, person, readPaths, reasonsOf, resourceAt } from './sampleApi';

const gives = (mediaType: string, schema: object = {}) => ({ responses: { 200: { description: 'OK', content: { [mediaType]: { schema } } } } });
const status = (code: number) => ({ responses: { [code]: { description: 'Done' } } });
const people = { '/people': { get: listOf(person) }, '/people/{id}': { get: answers(person) } };

describe('what is read as something else than records [spec: answers/has-its-place]', () => {
  it.each([
    ['a text', gives('text/plain', { type: 'string' }), 'text'],
    ['a web page', gives('text/html'), 'text'],
    ['a text that is sent as JSON', gives('application/json', { type: 'string' }), 'value'],
    ['a number', gives('application/json', { type: 'integer' }), 'value'],
    ['a file', gives('application/pdf'), 'file'],
    ['a file under a text type', gives('text/csv', { type: 'string', format: 'binary' }), 'file'],
    ['a file at another address', status(302), 'file'],
    ['no content', status(204), 'yes-or-no'],
    ['anything', gives('*/*'), 'unknown'],
    ['nothing that is described', status(200), 'unknown'],
  ])('is %s', (_, get, content) => {
    expect(resourceAt(readPaths({ '/thing': { get } }), '/thing')).toMatchObject({ kind: 'content', content, operations: { read: { path: '/thing' } } });
  });

  it('belongs to the record its address goes through, and takes no action from it', () => {
    const api = readPaths({ ...people, '/people/{id}/photo': { get: gives('image/png'), put: status(204) }, '/people/{id}/photo/crop': { post: status(204) } });

    expect(resourceAt(api, '/people/{id}/photo').parent).toMatchObject({ id: '/people' });
    expect(resourceAt(api, '/people').actions.map(({ operation: { method, path } }) => `${method} ${path}`)).toEqual(['PUT /people/{id}/photo', 'POST /people/{id}/photo/crop']);
  });

  it('is described JSON where a file stands beside it', () => {
    const content = { 'application/json': { schema: person }, 'application/pdf': {} };

    expect(resourceAt(readPaths({ '/thing': { get: { responses: { 200: { content } } } } }), '/thing').kind).toBe('object');
  });
});

it('an answer that never ends stays out, with the reason [spec: resources/left-out-operation-has-a-reason]', () => {
  const api = readPaths({ '/changes': { get: gives('text/event-stream', { type: 'string' }) } });

  expect(api.resources).toEqual([]);
  expect(reasonsOf(api)).toEqual({ 'GET /changes': 'endless-answer' });
});

it('plain values are records with one field [spec: resources/plain-values]', () => {
  const names = answers({ type: 'object', properties: { topics: { type: 'array', items: { type: 'string', description: 'A word' } } } });
  const topics = resourceAt(readPaths({ '/topics': { get: names } }), '/topics');

  expect(topics).toMatchObject({ kind: 'records', listAt: ['topics'], valueField: 'topic' });
  expect(topics.fields.map(({ name }) => name)).toEqual(['topic']);
});

it('a list in several forms has the fields of all of them [spec: resources/records-of-several-forms]', () => {
  const starred = { type: 'object', properties: { at: { type: 'string' }, person } };
  const either = answers({ anyOf: [{ type: 'array', items: person }, { type: 'array', items: starred }] });
  const people = resourceAt(readPaths({ '/people': { get: either } }), '/people');

  expect(people.kind).toBe('records');
  expect(people.fields.map(({ name }) => name).sort()).toEqual(['at', 'id', 'name', 'person']);
});

it('records without a description are records without fields [spec: resources/records-not-described]', () => {
  expect(resourceAt(readPaths({ '/things': { get: listOf({ type: 'object' }) } }), '/things')).toMatchObject({ kind: 'records', fields: [] });
});

it('what holds a list and is changed as a whole is an object [spec: resources/setting-that-holds-a-list]', () => {
  const rules = { type: 'object', properties: { words: { type: 'array', items: { type: 'string' } } } };
  const post = { ...status(204), requestBody: { content: { 'application/json': { schema: rules } } } };
  const api = readPaths({ '/muted-words': { get: answers(rules), post } });

  expect(resourceAt(api, '/muted-words')).toMatchObject({ kind: 'object' });
  expect(resourceAt(readPaths({ '/muted-words': { get: answers(rules) } }), '/muted-words').kind).toBe('records');
});
