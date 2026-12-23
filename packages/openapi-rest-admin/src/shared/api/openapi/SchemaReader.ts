import mergeAllOf from 'json-schema-merge-allof';
import type { DocumentProblem, RecordField, Schema, SchemaSource } from './types';

type Raw = Record<string, any>;

const NESTED_SCHEMA_KEYWORDS = [
  'not', 'if', 'then', 'else', 'contains', 'prefixItems', 'propertyNames', 'patternProperties', 'dependentSchemas',
  'dependentRequired', 'dependencies', 'unevaluatedItems', 'unevaluatedProperties', '$defs', 'definitions', 'discriminator',
];

const NAMING_KEYWORDS = ['$id', '$schema', '$anchor', '$dynamicAnchor', '$comment', '$defs'];

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

const isNullSchema = (schema: Raw) =>
  schema.type === 'null' || schema.const === null || (Array.isArray(schema.enum) && schema.enum.every((value) => value === null));

const without = (schema: Raw, ...keywords: string[]): Raw =>
  Object.fromEntries(Object.entries(schema).filter(([keyword]) => !keywords.includes(keyword)));

const together = (schemas: Raw[], keyword: 'allOf' | 'anyOf') => {
  const distinct = [...new Set(schemas)];
  return distinct.length === 1 ? distinct[0] : { [keyword]: distinct };
};

const bindDynamicAnchors = (target: Raw, definitions: Raw = {}): Raw => {
  const anchored = Object.values(definitions).filter((definition) => isObject(definition) && definition.$dynamicAnchor);
  if (anchored.length === 0) return target;
  const bind = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(bind);
    if (!isObject(node)) return node;
    const definition = anchored.find((candidate) => node.$dynamicRef === `#${candidate.$dynamicAnchor}`);
    return definition ?? Object.fromEntries(Object.entries(node).map(([key, value]) => [key, bind(value)]));
  };
  return bind(target) as Raw;
};

export class SchemaReader {
  readonly problems: DocumentProblem[] = [];
  private readonly targets = new Map<string, unknown>();
  private readonly schemas = new WeakMap<Raw, Schema>();
  private readonly records = new WeakMap<Schema, Schema>();
  private readonly reading = new Set<Raw>();

  readonly names: string[];

  constructor(private readonly root: Raw) {
    this.names = Object.keys(root.components?.schemas ?? {});
  }

  follow(node: unknown): Raw | undefined {
    const seen = new Set<string>();
    let current = node;
    while (isObject(current) && typeof current.$ref === 'string') {
      if (seen.has(current.$ref)) {
        this.report(current.$ref, 'the reference leads back to itself');
        return undefined;
      }
      seen.add(current.$ref);
      const target = this.lookup(current.$ref);
      const siblings = without(current, '$ref');
      current = isObject(target) ? { ...target, ...siblings } : undefined;
    }
    return isObject(current) ? current : undefined;
  }

  read(source: unknown): Schema {
    if (!isObject(source)) return {};
    const known = this.schemas.get(source);
    if (known) return known;
    this.reading.add(source);
    const schema = this.normalize(source) as Schema;
    this.reading.delete(source);
    this.schemas.set(source, schema);
    return schema;
  }

  readRecord(source: SchemaSource | undefined): Schema {
    const schema = this.read(source);
    const known = this.records.get(schema);
    if (known) return known;
    const record = this.foldVariants(schema as Raw) as Schema;
    this.records.set(schema, record);
    return record;
  }

  fieldsOf(record: Schema): RecordField[] {
    return Object.entries(record.properties ?? {}).map(([name, source]) => ({
      name,
      schema: this.read(source),
      required: record.required?.includes(name) ?? false,
    }));
  }

  expandRecord(source: SchemaSource, depth: number): Schema {
    return this.expand(this.readRecord(source), depth, []);
  }

  private expand(schema: Raw, depth: number, trail: Raw[]): Schema {
    const nested = schema.properties || schema.items || isObject(schema.additionalProperties) || schema.anyOf || schema.oneOf;
    if (nested && (depth === 0 || trail.includes(schema))) {
      return { ...(schema.type && { type: schema.type }), ...(schema.title && { title: schema.title }) } as Schema;
    }
    const inside = [...trail, schema];
    const expand = (source: unknown, levels: number) => this.expand(this.read(source), levels, inside);
    const result = without(schema, ...NESTED_SCHEMA_KEYWORDS);
    if (schema.properties) {
      result.properties = Object.fromEntries(
        Object.entries(schema.properties).map(([name, property]) => [name, expand(property, depth - 1)]),
      );
    }
    if (schema.items) result.items = expand(schema.items, depth);
    if (isObject(schema.additionalProperties)) {
      result.additionalProperties = expand(schema.additionalProperties, depth - 1);
    }
    for (const keyword of ['anyOf', 'oneOf']) {
      if (schema[keyword]) result[keyword] = schema[keyword].map((variant: unknown) => expand(variant, depth));
    }
    return result as Schema;
  }

  private normalize(source: Raw): Raw {
    const schema = this.resolve(source);
    return source.nullable === true && !schema.nullable ? { ...schema, nullable: true } : schema;
  }

  private resolve(source: Raw): Raw {
    if (typeof source.$ref === 'string') {
      const target = this.lookup(source.$ref);
      if (!isObject(target)) return {};
      if (this.reading.has(target)) {
        this.report(source.$ref, 'the definition is composed of itself');
        return {};
      }
      const siblings = without(source, '$ref', ...NAMING_KEYWORDS);
      const bound = bindDynamicAnchors(target, source.$defs);
      return Object.keys(siblings).length === 0 ? this.read(bound) : this.combine([siblings, bound]);
    }
    if (typeof source.$dynamicRef === 'string') {
      this.report(source.$dynamicRef, 'nothing in the document gives this dynamic reference a definition');
      return {};
    }
    if (Array.isArray(source.allOf)) return this.combine([without(source, 'allOf'), ...source.allOf]);

    for (const keyword of ['anyOf', 'oneOf']) {
      if (!Array.isArray(source[keyword])) continue;
      const variants = source[keyword].filter((variant: unknown) => isObject(variant) && !isNullSchema(variant));
      const nullable = variants.length < source[keyword].length;
      const rest = without(source, keyword);
      if (variants.length === 1) return { ...this.combine([rest, variants[0]]), ...(nullable && { nullable: true }) };
      if (nullable) return this.normalize({ ...rest, nullable: true, ...(variants.length > 1 && { [keyword]: variants }) });
    }
    return this.normalizeKeywords(source);
  }

  private normalizeKeywords(source: Raw): Raw {
    const schema = { ...source };
    if (Array.isArray(schema.type)) {
      const types = schema.type.filter((type: string) => type !== 'null');
      if (types.length < schema.type.length) schema.nullable = true;
      delete schema.type;
      if (types.length === 1) schema.type = types[0];
      else if (types.length > 1) schema.anyOf ??= types.map((type: string) => ({ type }));
    }
    if (!schema.type && schema.properties) schema.type = 'object';
    if (!schema.type && schema.items) schema.type = 'array';
    if (!schema.type && Array.isArray(schema.enum) && schema.enum.includes(null)) schema.nullable = true;
    if ('const' in schema) {
      schema.enum = [schema.const];
      delete schema.const;
    }
    if (Array.isArray(schema.examples)) {
      schema.example ??= schema.examples[0];
      delete schema.examples;
    }
    return schema;
  }

  private combine(sources: Raw[]): Raw {
    const parts = sources
      .map((source) => this.read(source as SchemaSource) as Raw)
      .filter((part) => Object.keys(part).length > 0);
    if (parts.length < 2) return parts[0] ?? {};

    const properties = this.gatherProperties(parts, 'allOf');
    const items = parts.flatMap((part) => (part.items ? [part.items] : []));
    const constraints = parts.map((part) => without(part, 'properties', 'items', 'nullable'));
    const merged = this.mergeConstraints(constraints);
    const nullable = parts.some((part) => part.nullable) && parts.every((part) => part.nullable || !part.type);
    return this.normalizeKeywords({
      ...merged,
      ...(properties && { properties }),
      ...(items.length > 0 && { items: together(items, 'allOf') }),
      ...(nullable && { nullable }),
    });
  }

  private mergeConstraints(constraints: Raw[]): Raw {
    try {
      return mergeAllOf({ allOf: constraints } as any, {
        deep: false,
        $refResolver: (ref: string) => this.lookup(ref) as any,
        resolvers: { defaultResolver: (values: any[]) => values[0] },
      } as mergeAllOf.Options) as Raw;
    } catch (error) {
      const title = constraints.map((part) => part.title).find(Boolean);
      const keyword = /path:"([^"]+)"/.exec((error as Error).message)?.[1];
      this.report(title ?? 'allOf', `the combined definitions contradict each other${keyword ? ` on "${keyword}"` : ''}`);
      return {};
    }
  }

  private foldVariants(schema: Raw): Raw {
    const keyword = ['anyOf', 'oneOf'].find((name) => Array.isArray(schema[name]));
    if (!keyword || (schema.type && schema.type !== 'object')) return schema;
    const variants = schema[keyword].map((variant: SchemaSource) => this.readRecord(variant) as Raw);
    if (variants.every((variant: Raw) => variant.type === 'array' && variant.items)) {
      return { ...without(schema, keyword), type: 'array', items: together(variants.map((variant: Raw) => variant.items), 'anyOf') };
    }
    if (!variants.every((variant: Raw) => variant.type === 'object' || variant.required)) return schema;

    const required = variants
      .map((variant: Raw) => (variant.required ?? []) as string[])
      .reduce((shared: string[], names: string[]) => shared.filter((name) => names.includes(name)));
    return {
      ...without(schema, keyword),
      type: 'object',
      properties: { ...this.gatherProperties(variants, 'anyOf'), ...schema.properties },
      required: [...new Set([...(schema.required ?? []), ...required])],
    };
  }

  private gatherProperties(schemas: Raw[], keyword: 'allOf' | 'anyOf'): Raw | undefined {
    const gathered = new Map<string, Raw[]>();
    for (const schema of schemas) {
      for (const [name, property] of Object.entries(schema.properties ?? {})) {
        gathered.set(name, [...(gathered.get(name) ?? []), property as Raw]);
      }
    }
    if (gathered.size === 0) return undefined;
    return Object.fromEntries([...gathered].map(([name, properties]) => [name, together(properties, keyword)]));
  }

  private lookup(reference: string): unknown {
    if (this.targets.has(reference)) return this.targets.get(reference);
    const target = this.locate(reference);
    this.targets.set(reference, target);
    if (target === undefined) {
      this.report(
        reference,
        reference.startsWith('#') ? 'the reference points at nothing' : 'references to other files are not supported',
      );
    }
    return target;
  }

  private locate(reference: string): unknown {
    if (!reference.startsWith('#/')) return reference === '#' ? this.root : undefined;
    return decodeURIComponent(reference.slice(2))
      .split('/')
      .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'))
      .reduce<any>((node, token) => (node && Object.hasOwn(node, token) ? node[token] : undefined), this.root);
  }

  private report(at: string, message: string): void {
    this.problems.push({ at, message });
  }
}
