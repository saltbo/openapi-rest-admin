export interface ServiceFact {
  name: string;
  value: string;
}

export interface ServiceEntry {
  id: string;
  name: string;
  group?: string;
  description?: string;
  facts: ServiceFact[];
  server: string;
  usesSignIn: boolean;
}

export interface ServiceGroup {
  name: string;
  entries: ServiceEntry[];
}

export const hostOf = ({ server }: ServiceEntry) => {
  const { host, pathname } = new URL(server);
  return `${host}${pathname.replace(/\/$/, '')}`;
};

export const pageOfService = (id: string) => `/s/${id}`;

export const factNamesOf = (entries: ServiceEntry[]): string[] => [...new Set(entries.flatMap(({ facts }) => facts.map(({ name }) => name)))];

export function groupServices(entries: ServiceEntry[]): ServiceGroup[] {
  return [...Map.groupBy(entries, ({ group }) => group ?? '')]
    .map(([name, grouped]) => ({ name, entries: grouped }))
    .sort((a, b) => Number(a.name === '') - Number(b.name === ''));
}

export function matchesService(entry: ServiceEntry, query: string): boolean {
  const text = `${entry.name} ${entry.id} ${entry.group ?? ''} ${hostOf(entry)}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
