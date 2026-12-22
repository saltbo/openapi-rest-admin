import { type AdapterRules, REACHING_ALL } from './AdapterRules';
import { type Address, collectionKeyOf, parametersIn } from './addresses';
import type { Place } from './describeResource';
import { tellApart, titleOfAction } from './titles';
import type { ActionGroup, ApiOperation, Refusal, ResourceAction } from './types';

export interface Unclaimed {
  operation: ApiOperation;
  address: Address;
}

interface Spot {
  place?: Place;
  onRecord: boolean;
  length: number;
}

interface Placed extends Unclaimed, Spot {
  name: string;
}

export function placeActions(unclaimed: Unclaimed[], located: Unclaimed[], places: Map<string, Place>, hasRecords: (key: string) => boolean, rules: AdapterRules) {
  const refused = new Map<ApiOperation, Refusal>();
  const groups = new Map<string, ActionGroup>();
  const collections = new Set(located.filter(({ address }) => address.parameters.at(-1)).map(({ address }) => collectionKeyOf(address, address.segments.length - 1)));
  const reachesAll = ({ operation, address }: Unclaimed) => REACHING_ALL.includes(operation.method) && collections.has(address.key);
  const placed = unclaimed.flatMap((one): Placed[] => {
    const spot = findSpot(one, places, hasRecords, rules);
    if (!('reason' in spot)) return [{ ...one, ...spot, name: shortNameOf(one, spot) }];
    refused.set(one.operation, spot);
    return [];
  });

  const ownerOf = ({ place, operation }: Placed) => place?.resource.id ?? `${operation.tags[0] ?? ''}`;
  for (const together of Map.groupBy(placed, (one) => JSON.stringify([one.place !== undefined, ownerOf(one)])).values()) {
    const [{ place }] = together;
    const taken = [...(place?.resource.actions ?? []).map(({ name }) => name), ...together.map(({ name }) => name)];
    for (const one of together) {
      const name = taken.filter((other) => other === one.name).length > 1 ? longNameOf(one) : one.name;
      const refusal = place ? offer(name, one, place, rules, reachesAll(one)) : undefined;
      if (refusal) refused.set(one.operation, refusal);
      if (place) continue;
      const tag = ownerOf(one);
      if (!groups.has(tag)) groups.set(tag, { tag, actions: [] });
      groups.get(tag)!.actions.push({ name, title: titleOfAction(one.operation, one.address), operation: one.operation, query: rules.queryOf(one.operation), onRecord: false, asks: asksOf(one), ...(reachesAll(one) && { reachesAll: true }) });
    }
  }
  for (const { resource } of places.values()) {
    const named = Object.keys(rules.settingsOf(resource.id).actions);
    const rankOf = ({ name }: ResourceAction) => (named.includes(name) ? named.indexOf(name) : named.length);
    resource.actions.sort((one, other) => rankOf(one) - rankOf(other));
  }
  for (const { actions } of [...[...places.values()].map(({ resource }) => resource), ...groups.values()]) tellApart(actions);
  return { refused, groups: [...groups.values()] };
}

function offer(name: string, one: Placed, { resource }: Place, rules: AdapterRules, isCollection: boolean): Refusal | undefined {
  const { operation, address, onRecord, length } = one;
  const rule = rules.settingsOf(resource.id).actions[name];
  if (rule) rules.fits(rule);
  if (rule?.value === null) return { reason: 'left-out', message: `The adapter says that ${resource.name} has no such action.` };
  const isWhole = resource.kind === 'records' && length === address.segments.length && REACHING_ALL.includes(operation.method);
  const reachesAll = rule?.value.reachesAll ?? (isWhole || isCollection);
  resource.actions.push({
    name,
    title: rule?.value.title ?? titleOfAction(operation, address, resource),
    operation,
    query: rules.queryOf(operation, rule?.value.query, `${rule?.at}/query`),
    onRecord,
    asks: asksOf(one),
    ...(reachesAll && { reachesAll }),
  });
  return undefined;
}

function findSpot({ operation, address }: Unclaimed, places: Map<string, Place>, hasRecords: (key: string) => boolean, rules: AdapterRules): Spot | Refusal {
  for (let length = address.segments.length; length > 0; length--) {
    const key = collectionKeyOf(address, length);
    const hidden = rules.hiddenAt(key);
    if (hidden) return hidden;
    const place = places.get(key);
    if (!place || place.resource.kind === 'content') continue;
    const { kind, identifier, operations } = place.resource;
    const isAddressed = kind === 'records' && !place.recordsAreListed && Boolean(address.parameters[length]);
    const takesOneValue = !address.parameters[length + 1] || hasRecords(key);
    const adds = isBareAddition(operation) && operations.read === undefined && length === address.segments.length - 1;
    return { place, length, onRecord: isAddressed && !adds && takesOneValue && (identifier.recognized || operations.read !== undefined) };
  }
  return { onRecord: false, length: 0 };
}

export const isBareAddition = ({ method, requestBody }: ApiOperation) => method === 'PUT' && !requestBody;

const asksOf = ({ address, length, onRecord }: Placed) => address.segments.slice(length + Number(onRecord)).flatMap(parametersIn);

function shortNameOf({ operation, address: { segments, parameters } }: Unclaimed, { length }: Spot): string {
  const word = segments.findLast((_, index) => index >= length && parameters[index] === null);
  return word ?? operation.method.toLowerCase();
}

const longNameOf = ({ operation, length }: Placed) => `${operation.method} ${operation.path.split('/').slice(length + 1).join('/')}`.trim();
