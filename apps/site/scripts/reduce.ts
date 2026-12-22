type Raw = Record<string, any>;

const NAMED = ['properties', 'patternProperties', '$defs', 'definitions', 'schemas', 'parameters', 'responses', 'requestBodies', 'headers', 'securitySchemes', 'securityDefinitions', 'paths', 'content', 'variables', 'dependentSchemas', 'mapping'];
const VALUES = ['default', 'const', 'enum', 'example', 'required', 'security'];
const UNREAD = ['externalDocs', 'callbacks', 'webhooks', 'xml', 'links', 'contact', 'termsOfService'];
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query'];

const SAMPLE_SECRETS = [
  /(?<=npm_)[A-Za-z0-9]{36}/g,
  /(?<="\w*token\w*":")[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,
  /(?<=https:\/\/hooks\.slack\.com\/services\/)[\w/-]+/g,
  /(?<=gh[pousr]_)[A-Za-z0-9]{36}/g,
  /(?<=[sr]k_(?:live|test)_)[A-Za-z0-9]{16,}/g,
  /(?<=do[opr]_v1_)[a-f0-9]{64}/g,
];

export const withoutSampleSecrets = (text: string): string => SAMPLE_SECRETS.reduce((safe, secret) => safe.replace(secret, 'example'), text);

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

export function reduce(document: Raw): Raw {
  const { info, tags, ...rest } = document;
  const reduced: Raw = keepRead({ ...rest, info, paths: mapValues(document.paths, reducePath) });
  const examples = document.components?.examples;
  return keepReferenced(examples ? { ...reduced, components: { ...reduced.components, examples } } : reduced);
}

function reducePath(path: Raw): Raw {
  return Object.fromEntries(Object.entries(path).map(([key, value]) => [key, METHODS.includes(key) ? reduceOperation(value) : value]));
}

function reduceOperation({ responses = {}, ...operation }: Raw): Raw {
  const answering = (statuses: RegExp) => Object.entries(responses).filter(([status]) => statuses.test(status));
  const kept = [/^2/, /^30[12378]$/, /^default$/].map(answering).find((found) => found.length > 0) ?? [];
  return { ...operation, responses: Object.fromEntries(kept) };
}

function keepRead(node: unknown, holdsNames = false): any {
  if (Array.isArray(node)) return node.map((item) => keepRead(item));
  if (!isObject(node)) return node;
  const members = Object.entries(node).filter(([key]) => holdsNames || !(key.startsWith('x-') || UNREAD.includes(key)));
  return Object.fromEntries(
    members.map(([key, value]) => {
      if (!holdsNames && VALUES.includes(key)) return [key, value];
      if (!holdsNames && key === 'examples') return [key, isObject(value) ? Object.fromEntries(Object.entries(value).slice(0, 1)) : value];
      return [key, keepRead(value, !holdsNames && NAMED.includes(key))];
    }),
  );
}

function keepReferenced(document: Raw): Raw {
  const { components = {}, definitions, parameters, responses, ...entry } = document;
  const holders: Raw = { components, ...(definitions && { definitions }), ...(parameters && { parameters }), ...(responses && { responses }) };
  const { securitySchemes } = components;
  const reached = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isObject(node)) return;
    if (typeof node.$ref === 'string') follow(node.$ref);
    Object.values(node).forEach(visit);
  };
  const follow = (reference: string) => {
    if (reached.has(reference)) return;
    reached.add(reference);
    const place = reference.slice(2).split('/').map((part) => decodeURIComponent(part).replaceAll('~1', '/').replaceAll('~0', '~'));
    const depth = place[0] === 'components' ? 3 : 2;
    reached.add(place.slice(0, depth).join('\n'));
    visit(place.slice(0, depth).reduce<any>((inner, part) => inner?.[part], holders));
  };
  visit(entry);
  const keep = (group: Raw, trail: string[]) => Object.fromEntries(Object.entries(group).filter(([name]) => reached.has([...trail, name].join('\n'))));
  const { components: all, ...older } = holders;
  return {
    ...entry,
    ...mapValues(older, (group, name) => keep(group, [name])),
    ...(document.components && {
      components: { ...(securitySchemes && { securitySchemes }), ...mapValues(without(all, 'securitySchemes'), (group, name) => keep(group, ['components', name])) },
    }),
  };
}

const without = (value: Raw, name: string): Raw => Object.fromEntries(Object.entries(value).filter(([key]) => key !== name));
const mapValues = (value: Raw, change: (inner: any, name: string) => any): Raw => Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, change(inner, key)]));
