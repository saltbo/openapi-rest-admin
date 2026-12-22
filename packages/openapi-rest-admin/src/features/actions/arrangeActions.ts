import type { ResourceAction } from '~/shared/api';

export const MOST_IN_MENU = 8;
const MOST_SHOWN = 3;
const SHOWN_BESIDE_MENU = 2;

export function arrangeActions(actions: ResourceAction[]): { ordinary: ResourceAction[]; reaching: ResourceAction[] } {
  return { ordinary: actions.filter(({ reachesAll }) => !reachesAll), reaching: actions.filter(({ reachesAll }) => reachesAll) };
}

export const shownAsButtons = (ordinary: ResourceAction[]): number => (ordinary.length > MOST_SHOWN ? SHOWN_BESIDE_MENU : ordinary.length);

export function groupActions(actions: ResourceAction[]): { tag: string; actions: ResourceAction[] }[] {
  const groups = Map.groupBy(actions, ({ operation }) => operation.tags[0] ?? '');
  return [...groups].map(([tag, grouped]) => ({ tag, actions: grouped })).sort((a, b) => Number(a.tag === '') - Number(b.tag === ''));
}

export function findActions(actions: ResourceAction[], query: string): ResourceAction[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const textOf = ({ title, operation: { path, summary, tags } }: ResourceAction) => [title, path, summary, ...tags].join(' ').toLowerCase();
  return actions.filter((action) => words.every((word) => textOf(action).includes(word)));
}
