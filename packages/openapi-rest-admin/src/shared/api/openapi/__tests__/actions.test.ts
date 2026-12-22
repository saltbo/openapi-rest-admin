import { describe, expect, it } from 'vitest';
import type { ResourceAction } from '..';
import { answers, listOf, person, readPaths, resourceAt } from './sampleApi';

const done = { responses: { 204: { description: 'Done' } } };
const says = (summary: string) => ({ ...done, summary });
const shown = (actions: ResourceAction[]) => actions.map(({ name, title, onRecord, asks }) => [name, title, onRecord ? 'record' : 'place', ...asks]);

const people = { '/people': { get: listOf(person) }, '/people/{id}': { get: answers(person) } };

describe('the nearest place [spec: actions/nearest-place]', () => {
  it('is the record whose address the operation extends, however many words lie between', () => {
    const api = readPaths({
      ...people,
      '/people/{id}/send_reminder': { post: done },
      '/people/{id}/photo': { put: done, delete: done },
      '/people/{id}/notes/{noteId}': { delete: says('Delete a note') },
      '/people/{id}/visits/latest/close': { post: says('Close the latest visit.') },
    });

    expect(shown(resourceAt(api, '/people').actions)).toEqual([
      ['send_reminder', 'Send reminder', 'record'],
      ['PUT {id}/photo', 'Set photo', 'record'],
      ['DELETE {id}/photo', 'Delete photo', 'record'],
      ['notes', 'Delete a note', 'record', 'noteId'],
      ['close', 'Close the latest visit', 'record'],
    ]);
    expect(api.unassigned).toEqual([]);
  });

  it('is a single object, or a resource closer than the record', () => {
    const api = readPaths({
      ...people,
      '/people/{id}/access': { get: answers({ type: 'object', properties: { level: { type: 'string' } } }) },
      '/people/{id}/access/reset': { post: done },
      '/people/{id}/pets': { get: listOf(person) },
      '/people/{id}/pets/import': { post: done },
      '/people/{id}/pets/{petId}/feed': { post: done },
    });

    expect(shown(resourceAt(api, '/people/{id}/access').actions)).toEqual([['reset', 'Access reset', 'place']]);
    expect(shown(resourceAt(api, '/people/{id}/pets').actions)).toEqual([
      ['import', 'Pets import', 'place'],
      ['feed', 'Feed', 'record'],
    ]);
    expect(resourceAt(api, '/people').actions).toEqual([]);
  });

  it('is the list for what reaches all of it, which is said of replacing and deleting', () => {
    const api = readPaths({ '/people': { get: listOf(person), put: done, patch: done, delete: done } });

    expect(resourceAt(api, '/people').actions.map(({ operation: { method }, reachesAll }) => [method, reachesAll])).toEqual([
      ['PUT', true],
      ['DELETE', true],
      ['PATCH', undefined],
    ]);
  });

  it('is asked about its whole list also where nothing reads that list, but its records have addresses', () => {
    const api = readPaths({ ...people, '/people/{id}/visits': { delete: done }, '/people/{id}/visits/{visitId}': { put: done }, '/people/{id}/photo': { delete: done }, '/tokens': { delete: done }, '/tokens/{token}': { put: done } });

    expect(resourceAt(api, '/people').actions.map(({ operation: { path }, reachesAll }) => [path, Boolean(reachesAll)])).toEqual([
      ['/people/{id}/visits', true],
      ['/people/{id}/visits/{visitId}', false],
      ['/people/{id}/photo', false],
    ]);
    expect(api.groups[0].actions.map(({ reachesAll }) => Boolean(reachesAll))).toEqual([true, false]);
  });

  it('is the tag when nothing that can be read stands before the operation [spec: actions/without-a-place]', () => {
    const api = readPaths({ ...people, '/login': { post: { ...done, tags: ['Session'] } }, '/tokens/{token}': { delete: { ...done, tags: ['Session'] } }, '/ping': { post: done } });

    expect(api.groups.map(({ tag, actions }) => [tag, shown(actions)])).toEqual([
      ['Session', [['login', 'Login', 'place'], ['tokens', 'Delete tokens', 'place', 'token']]],
      ['', [['ping', 'Ping', 'place']]],
    ]);
  });
});

it('an operation of unclear purpose has the title of the document [spec: actions/unclear-purpose]', () => {
  const api = readPaths({ ...people, '/people/{id}': { ...people['/people/{id}'], post: says('Update or invite') } });
  const { actions, operations } = resourceAt(api, '/people');

  expect(actions).toMatchObject([{ title: 'Update or invite', onRecord: true }]);
  expect(operations.update).toBeUndefined();
});

it('actions of one title are told apart by a word of their address or by their purpose [spec: actions/titles-apart]', () => {
  const same = says('Set the label');
  const api = readPaths({ ...people, '/people/{id}/first/label': { post: same }, '/people/{id}/second/label': { put: same, patch: same } });

  expect(resourceAt(api, '/people').actions.map(({ title }) => title)).toEqual(['Set the label (first)', 'Set the label (second)', 'Set the label (second)']);
  const short = readPaths({ '/{code}': { post: same }, '/first/{code}': { post: same } });
  expect(short.groups[0].actions.map(({ title }) => title)).toEqual(['Set the label (/{code})', 'Set the label (first)']);
  const alike = readPaths({ ...people, '/people/{id}/label': { put: same, patch: same } });
  expect(resourceAt(alike, '/people').actions.map(({ title }) => title)).toEqual(['Set the label (set)', 'Set the label (change)']);
});

it.each([
  ['Cancel a person', 'Cancel'],
  ['Delete a person', 'Delete a person'],
  ['Merge people. Both keep their notes.', 'Merge people'],
  ['<b>Move</b> to another team', 'Move to another team'],
])('an action says "%s" as "%s"', (summary, title) => {
  expect(resourceAt(readPaths({ ...people, '/people/{id}/act': { post: says(summary) } }), '/people').actions[0].title).toBe(title);
});

it('an entry is added at its own address when that takes nothing [spec: actions/adds-by-its-address]', () => {
  const taking = { ...done, requestBody: { content: { 'application/json': { schema: person } } } };
  const followed = readPaths({ '/followed': { get: listOf(person) }, '/followed/{name}': { put: says('Follow a person'), delete: done } });
  const { operations, actions } = resourceAt(followed, '/followed');

  expect(operations.replace).toBeUndefined();
  expect(shown(actions)[0].slice(1)).toEqual(['Follow a person', 'place', 'name']);
  const kept = readPaths({ '/people': people['/people'], '/people/{id}': { ...people['/people/{id}'], put: taking } });
  expect(resourceAt(kept, '/people').operations.replace?.method).toBe('PUT');
});
