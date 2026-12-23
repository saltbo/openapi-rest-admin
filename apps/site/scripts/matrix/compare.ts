import type { Measurement } from './measure.ts';

export type Kind = 'lost' | 'less' | 'more' | 'changed';

export interface Difference {
  kind: Kind;
  text: string;
}

const HEADINGS: [string, Kind[]][] = [
  ['Worse', ['lost', 'less']],
  ['Better', ['more']],
  ['Different', ['changed']],
];
const SHOWN = 25;
const ROLE = /^(list|create|read|replace|update|delete) of /;

export const countsOf = ({ identifiers, covered, leftOut }: Measurement) => ({
  resources: Object.keys(identifiers).length,
  identified: Object.values(identifiers).filter((identifier) => identifier !== null).length,
  covered: Object.keys(covered).length,
  operations: Object.keys(covered).length + Object.keys(leftOut).length,
});

export function compare(before: Measurement, after: Measurement): Difference[] {
  return [...compareResources(before, after), ...compareOperations(before, after), ...compareFacts(before, after)];
}

function* compareResources(before: Measurement, after: Measurement): Generator<Difference> {
  const hasOperation = (name: string) => name in after.covered || name in after.leftOut;
  const operationsOf = (id: string) => Object.keys(before.covered).filter((name) => before.covered[name].endsWith(` of ${id}`));
  for (const [id, identifier] of Object.entries(before.identifiers)) {
    if (!(id in after.identifiers)) {
      if (operationsOf(id).some(hasOperation)) yield { kind: 'lost', text: `${id} is no longer a resource` };
      else yield { kind: 'less', text: `${id} is no longer in the document` };
      continue;
    }
    const now = after.identifiers[id];
    if (identifier !== now) {
      if (now === null) yield { kind: 'lost', text: `${id} no longer has a recognized identifier, which was ${identifier}` };
      else if (identifier === null) yield { kind: 'more', text: `${id} has a recognized identifier, ${now}` };
      else yield { kind: 'changed', text: `${id} is identified by ${now}, not by ${identifier}` };
    }
    const [had, has] = [before.fields[id], after.fields[id]];
    if (had !== has) yield { kind: has < had ? 'less' : 'more', text: `${id} has ${has} fields, not ${had}` };
  }
  for (const id of Object.keys(after.identifiers)) {
    if (!(id in before.identifiers)) yield { kind: 'more', text: `${id} is a new resource` };
  }
}

function* compareOperations(before: Measurement, after: Measurement): Generator<Difference> {
  const purposes = new Set(Object.values(after.covered));
  for (const [name, purpose] of Object.entries(before.covered)) {
    const now = after.covered[name];
    if (name in after.leftOut) yield { kind: 'lost', text: `${name} is no longer covered: ${after.leftOut[name]}` };
    else if (now === undefined) yield { kind: 'less', text: `${name} is no longer in the document` };
    else if (now !== purpose) yield { kind: ROLE.test(purpose) && !purposes.has(purpose) ? 'lost' : 'changed', text: `${name} is ${now}, not ${purpose}` };
  }
  for (const [name, reason] of Object.entries(before.leftOut)) {
    const now = after.leftOut[name];
    if (name in after.covered) yield { kind: 'more', text: `${name} is covered: ${after.covered[name]}` };
    else if (now === undefined) yield { kind: 'changed', text: `${name}, which was left out, is no longer in the document` };
    else if (now !== reason) yield { kind: 'changed', text: `${name} is left out for ${now}, not for ${reason}` };
  }
  const isNew = (name: string) => !(name in before.covered || name in before.leftOut);
  for (const [name, purpose] of Object.entries(after.covered)) {
    if (isNew(name)) yield { kind: 'more', text: `${name} is new: ${purpose}` };
  }
  for (const [name, reason] of Object.entries(after.leftOut)) {
    if (isNew(name)) yield { kind: 'changed', text: `${name} is new and left out: ${reason}` };
  }
}

function* compareFacts(before: Measurement, after: Measurement): Generator<Difference> {
  if (before.version !== after.version) yield { kind: 'changed', text: `the document has version ${after.version}, not ${before.version}` };
  for (const [at, message] of Object.entries(after.unusedRules ?? {})) {
    if (!(at in (before.unusedRules ?? {}))) yield { kind: 'lost', text: `a rule of the adapter finds nothing, ${at}: ${message}` };
  }
  if (before.isAdapted !== after.isAdapted) yield { kind: 'changed', text: after.isAdapted ? 'it has an adapter now' : 'it has no adapter now' };
}

export function describe(id: string, before: Measurement, after: Measurement): string {
  const differences = compare(before, after);
  if (differences.length === 0) return '';
  const [had, has] = [countsOf(before), countsOf(after)];
  const count = (name: string, of: keyof typeof had) => `${name} ${had[of]}${had[of] === has[of] ? '' : ` -> ${has[of]}`}`;
  return [
    `${id}: ${count('resources', 'resources')}, ${count('with an identifier', 'identified')}, ${count('covered operations', 'covered')}, ${count('of', 'operations')}`,
    ...HEADINGS.flatMap(([heading, kinds]) => {
      const texts = differences.filter(({ kind }) => kinds.includes(kind)).map(({ text }) => `    ${text}`);
      if (texts.length === 0) return [];
      return [`  ${heading}:`, ...texts.slice(0, SHOWN), ...(texts.length > SHOWN ? [`    and ${texts.length - SHOWN} more`] : [])];
    }),
  ].join('\n');
}
