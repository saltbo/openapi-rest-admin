import { type ActionGroup, hasList, type Resource } from '~/shared/api';
import { titleOf } from '~/shared/lib/names';

export interface IndexedResource {
  resource: Resource;
  title: string;
  tag: string;
  text: string;
}

export interface IndexedActions {
  group: ActionGroup;
  text: string;
}

export interface ResourceGroup {
  key: string;
  tag: string;
  entries: IndexedResource[];
  details: IndexedResource[];
  actions?: ActionGroup;
}

const MOST_BESIDE = 3;
const MANY_RESOURCES = 24;
const MOST_CHIEF = 6;

export function indexResources(resources: Resource[]): IndexedResource[] {
  return resources.map((resource) => {
    const { id, title, tags } = resource;
    const [tag = ''] = tags;
    return { resource, title, tag, text: `${title} ${id} ${tags.join(' ')}`.toLowerCase() };
  });
}

export function indexActions(groups: ActionGroup[]): IndexedActions[] {
  return groups.map((group) => ({ group, text: [group.tag, ...group.actions.map(({ title, operation: { path } }) => `${title} ${path}`)].join(' ').toLowerCase() }));
}

export function groupByTag(entries: IndexedResource[], actions: ActionGroup[]): ResourceGroup[] {
  const own = entries.filter(({ resource }) => !resource.parent);
  const leading = own.filter(({ resource }) => resource.comesFirst);
  const groups = Map.groupBy(own.filter((entry) => !leading.includes(entry)), ({ tag }) => tag);
  const tags = new Set([...groups.keys(), ...actions.map(({ tag }) => tag)]);
  const placeOf = (group: ResourceGroup) => (group.tag === '' ? 2 : Number(!standsAlone(group)));
  const tagged = [...tags].map((tag) => ({ key: `tag ${tag}`, tag, ...arrange(groups.get(tag) ?? []), actions: actions.find((group) => group.tag === tag) }));
  return [...leading.map((entry) => ({ key: entry.resource.id, tag: entry.tag, entries: [entry], details: [] })), ...tagged.sort((a, b) => placeOf(a) - placeOf(b))];
}

function arrange(entries: IndexedResource[]): Pick<ResourceGroup, 'entries' | 'details'> {
  const rankOf = ({ resource }: IndexedResource) => (resource.kind === 'content' ? 3 : resource.kind === 'object' ? 2 : Number(!hasList(resource)));
  const ordered = [...entries].sort((a, b) => rankOf(a) - rankOf(b));
  const records = ordered.filter(({ resource }) => resource.kind === 'records');
  const objects = ordered.slice(records.length);
  return records.length > 0 && objects.length > MOST_BESIDE ? { entries: records, details: objects } : { entries: ordered, details: [] };
}

export const hasOnlyActions = ({ entries, details, actions }: ResourceGroup) => actions !== undefined && entries.length + details.length === 0;

export const standsAlone = ({ tag, entries, details, actions }: ResourceGroup) =>
  !actions && entries.length === 1 && details.length === 0 && (entries[0].resource.comesFirst || titleOf(entries[0].title).toLowerCase() === titleOf(tag).toLowerCase());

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

export function findActionGroups(indexed: IndexedActions[], query: string): ActionGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return indexed.filter(({ text }) => words.every((word) => text.includes(word))).map(({ group }) => group);
}

export const repeatedTitles = (entries: IndexedResource[]): Set<string> => {
  const seen = new Set<string>();
  return new Set(entries.map(({ title }) => title).filter((title) => seen.has(title) || !seen.add(title)));
};

export function chiefOf(entries: IndexedResource[]): IndexedResource[] {
  const own = entries.filter(({ resource }) => !resource.parent);
  if (own.length <= MANY_RESOURCES) return [];
  const weightOf = ({ resource: { operations, actions, children } }: IndexedResource) => 2 * Object.keys(operations).length + actions.length + children.length;
  return own
    .filter(({ resource }) => hasList(resource) && resource.missingParameters.length === 0)
    .sort((a, b) => weightOf(b) - weightOf(a))
    .slice(0, MOST_CHIEF);
}
