import { expect, it } from 'vitest';
import { titleOfTag } from '~/shared/lib/names';
import { answers, listOf, person, readPaths } from '~/shared/api/openapi/__tests__/sampleApi';
import { findActionGroups, findResources, groupByTag, indexActions, indexResources, standsAlone } from '../resourceIndex';

const tagged = (tag: string) => ({ get: listOf(person, { tags: [tag] }) });
const entries = indexResources(
  readPaths({
    '/health': { get: listOf(person) },
    '/zones': tagged('Zones'),
    '/zones/{id}': { get: answers(person) },
    '/zones/{id}/dns_records': tagged('DNS'),
    '/accounts/dns_settings': tagged('DNS'),
  }).resources,
);
const found = (query: string) => findResources(entries, query).map(({ resource }) => resource.id);

it('groups the resources that stand on their own by tag, with the untagged last', () => {
  expect(groupByTag(entries, []).map(({ tag, entries: grouped }) => [tag, grouped.map(({ title }) => title)])).toEqual([
    ['Zones', ['Zones']],
    ['DNS', ['Dns settings']],
    ['', ['Health']],
  ]);
});

it('keeps many single objects of a tag apart from its records, and a few beside them [spec: browsing/objects-in-the-navigation]', () => {
  const object = (tag: string) => ({ get: { ...answers(person), tags: [tag] } });
  const objects = (tag: string, count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`/${tag}/setting${index}`, object(tag)]));
  const paths = { ...objects('Mail', 4), '/mails/{id}': object('Mail'), '/mailboxes': tagged('Mail'), ...objects('Web', 3), '/sites': tagged('Web'), ...objects('Reports', 5) };
  const groups = groupByTag(indexResources(readPaths(paths).resources), []);

  expect(groups.map(({ tag, entries: beside, details }) => [tag, beside.map(({ title }) => title), details.length])).toEqual([
    ['Mail', ['Mailboxes', 'Mails'], 4],
    ['Web', ['Sites', 'Web setting0', 'Web setting1', 'Web setting2'], 0],
    ['Reports', expect.objectContaining({ length: 5 }), 0],
  ]);
});

it('starts with what the adapter puts first, apart from its tag [spec: adapters/what-comes-first]', () => {
  const paths = { '/codes': tagged('Codes'), '/logs': tagged('Work'), '/projects': tagged('Work'), '/tasks': tagged('Work') };
  const groups = groupByTag(indexResources(readPaths(paths, {}, { version: 1, first: ['/tasks', '/projects'] }).resources), []);

  expect(groups.map((group) => [group.tag, group.entries.map(({ title }) => title), standsAlone(group)])).toEqual([
    ['Work', ['Tasks'], true],
    ['Work', ['Projects'], true],
    ['Codes', ['Codes'], true],
    ['Work', ['Logs'], false],
  ]);
  expect(new Set(groups.map(({ key }) => key)).size).toBe(4);
});

it('finds a resource by name, address, and tag, also one under a record', () => {
  expect(found('dns')).toEqual(['/accounts/dns_settings', '/zones/{id}/dns_records']);
  expect(found('zones')).toEqual(['/zones', '/zones/{id}/dns_records']);
  expect(found('zones record')).toEqual(['/zones/{id}/dns_records']);
  expect(found('nothing')).toEqual([]);
});

it('finds the actions of a tag that belong to no resource, beside its resources or on their own [spec: actions/without-a-place]', () => {
  const act = (tag: string, summary: string) => ({ post: { tags: [tag], summary, responses: {} } });
  const api = readPaths({ '/zones': tagged('Zones'), '/imports': act('Zones', 'Import a zone'), '/login': act('Session', 'Log in') });
  const actions = indexActions(api.groups);

  expect(groupByTag(indexResources(api.resources), api.groups).map(({ tag, entries: beside, actions: own }) => [tag, beside.length, own?.actions.length])).toEqual([
    ['Zones', 1, 1],
    ['Session', 0, 1],
  ]);
  expect(findActionGroups(actions, 'log in').map(({ tag }) => tag)).toEqual(['Session']);
});

it('writes a tag that is an identifier as words, and leaves one that a person wrote', () => {
  expect(['core_v1', 'flowcontrolApiserver_v1', 'Load Balancers', 'DNS', 'fine-tuning jobs'].map(titleOfTag)).toEqual(['Core v1', 'Flowcontrol Apiserver v1', 'Load Balancers', 'DNS', 'Fine tuning jobs']);
});
