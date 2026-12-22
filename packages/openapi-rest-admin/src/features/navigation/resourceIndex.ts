import type { Resource } from '~/shared/api';
import { titleOf } from '~/shared/lib/names';

export interface IndexedResource {
  resource: Resource;
  title: string;
  tag: string;
  text: string;
}

export interface ResourceGroup {
  tag: string;
  entries: IndexedResource[];
}

export function indexResources(resources: Resource[]): IndexedResource[] {
  return resources.map((resource) => {
    const title = titleOf(resource.name);
    const [tag = ''] = resource.tags;
    return { resource, title, tag, text: `${title} ${resource.id} ${resource.tags.join(' ')}`.toLowerCase() };
  });
}

export function groupByTag(entries: IndexedResource[]): ResourceGroup[] {
  const groups = Map.groupBy(
    entries.filter(({ resource }) => !resource.parent),
    ({ tag }) => tag,
  );
  return [...groups]
    .map(([tag, grouped]) => ({ tag, entries: grouped }))
    .sort((a, b) => Number(a.tag === '') - Number(b.tag === ''));
}

export const isNamedByItsEntry = ({ tag, entries }: ResourceGroup) => entries.length === 1 && entries[0].title.toLowerCase() === tag.toLowerCase();

export function findResources(entries: IndexedResource[], query: string): IndexedResource[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const [first] = words;
  const rankOf = ({ title, resource }: IndexedResource) => {
    const name = title.toLowerCase();
    if (name === query.trim().toLowerCase()) return 0;
    if (name.startsWith(first)) return 1;
    return name.includes(first) ? 2 : 3 + Number(resource.parent !== null);
  };
  return entries
    .filter(({ text }) => words.every((word) => text.includes(word)))
    .map((entry) => [rankOf(entry), entry] as const)
    .sort(([a, first], [b, second]) => a - b || first.resource.id.length - second.resource.id.length)
    .map(([, entry]) => entry);
}

export const repeatedTitles = (entries: IndexedResource[]): Set<string> => {
  const seen = new Set<string>();
  return new Set(entries.map(({ title }) => title).filter((title) => seen.has(title) || !seen.add(title)));
};
