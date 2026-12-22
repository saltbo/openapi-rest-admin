import type { Api, Operation, Resource, Role } from 'openapi-rest-admin';

export interface Route {
  operation: Operation;
  values: Record<string, string>;
  resource?: Resource;
  role?: Role;
}

const PARAMETER = /\{([^{}]+)\}/g;

const ORIGIN = /^([a-z][a-z0-9+.-]*|\{[^{}]+\}):\/\/[^/]*/i;

const segmentsOf = (path: string) => path.replace(/\?.*$/, '').split('/').filter(Boolean);

const parametersOf = (path: string) => [...path.matchAll(PARAMETER)].map(([, name]) => name);

export function findRoute(api: Api, method: string, pathname: string): Route | undefined {
  const [closest] = api.operations
    .filter((operation) => operation.method === method)
    .flatMap((operation) => {
      const bases = (operation.servers ?? api.serverChoices).map(({ url }) => patternOf(url.replace(ORIGIN, '').replace(/\/$/, ''), '.+'));
      const values = readValues(operation, new RegExp(`^(?:${bases.join('|')})${patternOf(operation.path.replace(/\?.*$/, ''), '([^/]+)')}$`).exec(pathname));
      return values ? [{ operation, values }] : [];
    })
    .sort((a, b) => Object.keys(a.values).length - Object.keys(b.values).length);
  if (!closest) return undefined;
  for (const resource of api.resources) {
    const [role] = Object.entries(resource.operations).find(([, operation]) => operation === closest.operation) ?? [];
    if (role) return { ...closest, resource, role: role as Role };
  }
  return closest;
}

const patternOf = (template: string, value: string) =>
  template
    .split(PARAMETER)
    .map((part, index) => (index % 2 ? value : part.replace(/[^\x21-\x7e]+/g, encodeURIComponent).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('');

function readValues({ path, parameters }: Operation, match: RegExpExecArray | null): Record<string, string> | undefined {
  if (!match) return undefined;
  const styleOf = (name: string) => parameters.find((parameter) => parameter.in === 'path' && parameter.name === name)?.style;
  return Object.fromEntries(parametersOf(path).map((name, index) => [name, decodeURIComponent(withoutStyle(match[index + 1], styleOf(name)))]));
}

function withoutStyle(value: string, style?: string): string {
  if (style === 'label') return value.slice(1);
  return style === 'matrix' ? value.slice(value.indexOf('=') + 1) : value;
}

export function isListedByPlace(resource: Resource): boolean {
  const { list, read } = resource.operations;
  const operation = (list ?? read)!;
  const values = Object.fromEntries(parametersOf(operation.path).map((name) => [name, '']));
  return placeOfRecord(resource, { operation, values }).collectionValues !== undefined;
}

export function placeOfRecord({ id }: Resource, { operation, values }: Route): { collectionValues?: Record<string, string>; identifier?: string } {
  const own = parametersOf(id);
  const given = Object.entries(values);
  const isUnder = shapeOf(operation.path).startsWith(`${shapeOf(id)}/`) || shapeOf(operation.path) === shapeOf(id);
  if (isUnder) {
    return { collectionValues: Object.fromEntries(own.map((name, index) => [name, given[index][1]])), identifier: given[own.length]?.[1] };
  }
  const isComplete = own.every((name) => name in values);
  return {
    ...(isComplete && { collectionValues: Object.fromEntries(own.map((name) => [name, values[name]])) }),
    identifier: given.find(([name]) => !own.includes(name))?.[1],
  };
}

const shapeOf = (path: string) => segmentsOf(path.replace(/\.(json|xml)$/i, '')).join('/').replace(PARAMETER, '{}');
