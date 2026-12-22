import pluralize from 'pluralize';

const FORMAT_EXTENSION = /\.(json|xml)$/i;
const PARAMETER = /^\{([^{}]+)\}$/;

export interface Address {
  key: string;
  segments: string[];
  parameters: (string | null)[];
}

export function parseAddress(path: string): Address {
  const segments = path.replace(/\?.*$/, '').replace(/\/+$/, '').replace(FORMAT_EXTENSION, '').split('/').slice(1);
  const parameters = segments.map((segment) => PARAMETER.exec(segment)?.[1] ?? null);
  return { key: keyOf(segments, parameters), segments, parameters };
}

function keyOf(segments: string[], parameters: (string | null)[]): string {
  return segments.map((segment, index) => `/${parameters[index] === null ? segment : '{}'}`).join('');
}

export function endsInParameter(address: Address): boolean {
  return address.parameters.length > 0 && address.parameters.at(-1) !== null;
}

export function collectionKeyOf(address: Address, parameterIndex: number): string {
  return keyOf(address.segments.slice(0, parameterIndex), address.parameters);
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function matchPath(template: string, path: string): Record<string, string> | null {
  const parts = template.split(/\{([^{}]+)\}/);
  const names = parts.filter((_, index) => index % 2 === 1);
  const pattern = parts.map((part, index) => (index % 2 ? '([^/]+)' : `(?:${literal(part)}|${literal(encodeURI(part))})`)).join('');
  const match = new RegExp(`^${pattern}$`).exec(path);
  return match && Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(match[index + 1])]));
}

export function fitsPattern(pattern: string, path: string): boolean {
  return new RegExp(`^${pattern.split('*').map(literal).join('.*')}$`).test(path);
}

export function wordsOf(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word === 'identifier' ? 'id' : word));
}

export const joined = (name: string): string => wordsOf(name).join('');

export function nounOf(name: string): string[] {
  const words = wordsOf(name);
  return words.map((word, index) => (index === words.length - 1 ? pluralize.singular(word) : word));
}

export function isSameNoun(a: string[], b: string[]): boolean {
  const [first, second] = [a.join(' '), b.join(' ')];
  return first === second || first.endsWith(` ${second}`) || second.endsWith(` ${first}`) || a.join('') === b.join('');
}

export function recordParametersOf(collection: string, path: string): string[] {
  const own = parseAddress(collection);
  const { parameters } = parseAddress(path);
  const beyond = isUnder(path, collection)
    ? parameters.slice(own.segments.length)
    : parameters.filter((parameter) => !own.parameters.includes(parameter));
  return beyond.filter((parameter) => parameter !== null);
}

export function isUnder(path: string, collection: string): boolean {
  return `${parseAddress(path).key}/`.startsWith(`${parseAddress(collection).key}/`);
}

export function baseKeyOf(address: Address): string {
  return collectionKeyOf(address, address.segments.length - 1);
}

export function parametersIn(segment: string): string[] {
  return [...segment.matchAll(/\{([^{}]+)\}/g)].map(([, name]) => name);
}
