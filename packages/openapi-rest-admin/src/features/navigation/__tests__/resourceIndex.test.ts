import { expect, it } from 'vitest';
import { answers, listOf, person, readPaths } from '~/shared/api/openapi/__tests__/sampleApi';
import { findResources, groupByTag, indexResources } from '../resourceIndex';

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
  expect(groupByTag(entries).map(({ tag, entries: grouped }) => [tag, grouped.map(({ title }) => title)])).toEqual([
    ['Zones', ['Zones']],
    ['DNS', ['Dns settings']],
    ['', ['Health']],
  ]);
});

it('keeps many single objects of a tag apart from its records, and a few beside them [spec: browsing/objects-in-the-navigation]', () => {
  const object = (tag: string) => ({ get: { ...answers(person), tags: [tag] } });
  const objects = (tag: string, count: number) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`/${tag}/setting${index}`, object(tag)]));
  const paths = { ...objects('Mail', 4), '/mails/{id}': object('Mail'), '/mailboxes': tagged('Mail'), ...objects('Web', 3), '/sites': tagged('Web'), ...objects('Reports', 5) };
  const groups = groupByTag(indexResources(readPaths(paths).resources));

  expect(groups.map(({ tag, entries: beside, details }) => [tag, beside.map(({ title }) => title), details.length])).toEqual([
    ['Mail', ['Mailboxes', 'Mails'], 4],
    ['Web', ['Sites', 'Web setting0', 'Web setting1', 'Web setting2'], 0],
    ['Reports', expect.objectContaining({ length: 5 }), 0],
  ]);
});

it('finds a resource by name, address, and tag, also one under a record', () => {
  expect(found('dns')).toEqual(['/accounts/dns_settings', '/zones/{id}/dns_records']);
  expect(found('zones')).toEqual(['/zones', '/zones/{id}/dns_records']);
  expect(found('zones record')).toEqual(['/zones/{id}/dns_records']);
  expect(found('nothing')).toEqual([]);
});
