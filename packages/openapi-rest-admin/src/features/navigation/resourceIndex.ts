import { hasList, type Resource } from '~/shared/api';

export interface IndexedResource {
  resource: Resource;
  title: string;
  tag: string;
  text: string;
}

export interface ResourceGroup {
  tag: string;
  entries: IndexedResource[];
  details: IndexedResource[];
}

const MOST_BESIDE = 3;

export function indexResources(resources: Resource[]): IndexedResource[] {
  return resources.map((resource) => {
    const { id, title, tags } = resource;
    const [tag = ''] = tags;
    return { resource, title, tag, text: `${title} ${id} ${tags.join(' ')}`.toLowerCase() };
  });
}

export function groupByTag(entries: IndexedResource[]): ResourceGroup[] {
  const groups = Map.groupBy(
    entries.filter(({ resource }) => !resource.parent),
    ({ tag }) => tag,
  );
  return [...groups].map(([tag, grouped]) => ({ tag, ...arrange(grouped) })).sort((a, b) => Number(a.tag === '') - Number(b.tag === ''));
}

function arrange(entries: IndexedResource[]): Omit<ResourceGroup, 'tag'> {
  const rankOf = ({ resource }: IndexedResource) => (resource.kind === 'object' ? 2 : Number(!hasList(resource)));
  const ordered = [...entries].sort((a, b) => rankOf(a) - rankOf(b));
  const records = ordered.filter(({ resource }) => resource.kind === 'records');
  const objects = ordered.slice(records.length);
  return records.length > 0 && objects.length > MOST_BESIDE ? { entries: records, details: objects } : { entries: ordered, details: [] };
}

export const isNamedByItsEntry = ({ tag, entries, details }: ResourceGroup) => entries.length === 1 && details.length === 0 && entries[0].title.toLowerCase() === tag.toLowerCase();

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
