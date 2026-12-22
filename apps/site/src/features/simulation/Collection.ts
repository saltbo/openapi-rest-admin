import type { Operation, Resource, Schema } from 'openapi-rest-admin';
import pluralize from 'pluralize';
import { fit } from './fit';
import { type Fields, isObject, place, schemaAt, valueAt } from './places';
import { generate, generateIdentifier, generateMap, startSeries } from './generate';

const FIRST_RECORDS = 24;
const NAMES_OF_THE_PARENT = ['id', 'name'];

export class Collection {
  records: Fields[] = [];
  private made = 0;
  private readonly opened = new Map<string, Fields | null>();
  private readonly fields: [string, Schema][];

  constructor(
    readonly resource: Resource,
    private readonly addressValues: Record<string, string>,
    private readonly key: string,
  ) {
    this.fields = Object.entries(resource.schema.properties ?? {}) as [string, Schema][];
    for (const example of this.listedExamples()) {
      this.add(this.identifierOf(example) === undefined ? this.withIdentifierOf(example, this.generateRecord()) : example);
    }
    for (let attempt = 0; resource.kind === 'records' && attempt < 2 * FIRST_RECORDS && this.records.length < FIRST_RECORDS; attempt += 1) this.add(this.generateRecord());
  }

  find(identifier: string | undefined): Fields | undefined {
    if (identifier === undefined) return undefined;
    if (this.resource.identifier.recognized) return this.records.find((record) => this.identifierOf(record) === identifier);
    if (!this.opened.has(identifier)) this.opened.set(identifier, this.generateRecord());
    return this.opened.get(identifier) ?? undefined;
  }

  get someIdentifiers(): string[] {
    return this.records.slice(0, 3).flatMap((record) => this.identifierOf(record) ?? []);
  }

  identifierOf(record: Fields): string | undefined {
    const { identifier } = this.resource;
    const value = identifier.recognized ? valueAt(record, identifier.at) : undefined;
    return value === undefined || value === null ? undefined : String(value);
  }

  identifierIn(body: Fields, operation: Operation): string | undefined {
    return this.identifierOf(this.unwrap(body, operation).given);
  }

  create(body: Fields, operation: Operation): Fields | undefined {
    const { given, accepted } = this.unwrap(body, operation);
    const generated = this.generateUnusedRecord();
    const record: Fields = {};
    for (const [name, schema] of this.fields) {
      const fitted = schema.readOnly ? undefined : fit(given[name], schema);
      if (fitted !== undefined) record[name] = fitted;
      else if (given[name] !== undefined && given[name] !== '') record[name] = generated[name];
      else if (!accepted.includes(name) && this.resource.schema.required?.includes(name)) record[name] = schema.nullable ? null : generated[name];
    }
    const addressed = this.withAddress(record);
    const identified = this.identifierOf(addressed) === undefined ? this.withIdentifierOf(addressed, generated) : addressed;
    if (this.find(this.identifierOf(identified))) return undefined;
    this.records.unshift(identified);
    return identified;
  }

  createAt(identifier: string, body: Fields, operation: Operation): Fields {
    this.opened.set(identifier, {});
    return this.change(identifier, body, operation)!;
  }

  change(identifier: string | undefined, body: Fields, operation: Operation): Fields | undefined {
    const { given, accepted } = this.unwrap(body, operation);
    const current = this.find(identifier)!;
    const changed = { ...current };
    for (const [name, schema] of this.fields) {
      const fitted = schema.readOnly ? undefined : fit(given[name], schema);
      if (fitted !== undefined) changed[name] = isObject(fitted) && typeof given[name] === 'boolean' ? { ...(changed[name] as Fields), ...fitted } : fitted;
      else if (given[name] === undefined && operation === this.resource.operations.replace && accepted.includes(name)) delete changed[name];
    }
    if (this.fields.length === 0) Object.assign(changed, given);
    const addressed = this.withAddress(changed);
    const identified = this.identifierOf(addressed) === undefined ? this.withIdentifierOf(addressed, current) : addressed;
    if (!this.resource.identifier.recognized) {
      this.opened.set(identifier!, identified);
      return identified;
    }
    const other = this.find(this.identifierOf(identified));
    if (other && other !== current) return undefined;
    this.records[this.records.indexOf(current)] = identified;
    return identified;
  }

  delete(identifier: string | undefined): void {
    if (this.resource.identifier.recognized) this.records = this.records.filter((record) => record !== this.find(identifier));
    else this.opened.set(identifier!, null);
  }

  reset(identifier: string): void {
    this.opened.delete(identifier);
    this.made = 0;
  }

  addMatching(values: Fields): void {
    for (let count = 0; count < FIRST_RECORDS; count += 1) this.add({ ...this.generateRecord(), ...values });
  }

  private add(record: Fields): void {
    const identifier = this.identifierOf(record);
    if (identifier === undefined || !this.find(identifier)) this.records.push(record);
  }

  private listedExamples(): Fields[] {
    const { operations, listAt } = this.resource;
    const listed = valueAt(operations.list?.response?.example, listAt);
    return Array.isArray(listed) ? listed.filter(isObject) : [];
  }

  private recordExample(): Fields | undefined {
    const { operations, recordAt, schema } = this.resource;
    const examples = this.listedExamples();
    const listed = examples[this.made % examples.length];
    const read = recordAt ? valueAt(operations.read?.response?.example, recordAt) : undefined;
    return [listed, read, schema.example].find(isObject);
  }

  private generateUnusedRecord(): Fields {
    let record = this.generateRecord();
    for (let taken = this.records.length; taken > 0 && this.find(this.identifierOf(record)); taken -= 1) record = this.generateRecord();
    return record;
  }

  private withAddress(record: Fields): Fields {
    const { identifier, schema } = this.resource;
    const own = identifier.recognized ? identifier.at : [];
    const places = own.length > 1 ? [[], own.slice(0, -1)] : [[]];
    return places
      .flatMap((parent) => Object.entries(schemaAt(schema, parent)?.properties ?? {}).map(([field, fieldSchema]) => ({ at: [...parent, field], fieldSchema: fieldSchema as Schema })))
      .reduce<Fields>((placed, { at, fieldSchema }) => {
        const field = at.at(-1)!;
        const [, value] = Object.entries(this.addressValues).find(([parameter]) => plain(parameter) === plain(field)) ?? [];
        const fitted = NAMES_OF_THE_PARENT.includes(field) || at.join() === own.join() ? undefined : fit(value, fieldSchema);
        return fitted === undefined ? placed : (place(fitted, at, placed) as Fields);
      }, record);
  }

  private generateRecord(): Fields {
    this.made += 1;
    startSeries(`${this.key} ${this.made}`);
    const { schema, identifier, name } = this.resource;
    const example = this.recordExample();
    const isExample = this.made === 1 && this.listedExamples().length === 0;
    const generated = generate(schema, { name, owner: name, example, isExample }) as Fields;
    const record = this.withAddress(this.fields.length === 0 && Object.keys(generated).length === 0 ? generateMap(schema) : generated);
    if (!identifier.recognized) return record;
    const given = valueAt(example, identifier.at) ?? schemaAt(schema, identifier.at)?.example;
    if (isExample && given !== undefined) return record;
    return place(this.nextIdentifier(schemaAt(schema, identifier.at)), identifier.at, record) as Fields;
  }

  private nextIdentifier(schema: Schema | undefined): string | number {
    const [variant] = (schema?.type ? undefined : (schema?.oneOf ?? schema?.anyOf)) ?? [];
    if (variant) return this.nextIdentifier(variant as Schema);
    if (schema?.enum) return schema.enum[(this.made - 1) % schema.enum.length];
    if (schema?.type === 'integer' || schema?.type === 'number') {
      const { maximum = Number.POSITIVE_INFINITY } = schema;
      const first = Math.min(Math.max(schema.minimum ?? 1, 1), maximum);
      return first + ((this.made - 1) % (maximum - first + 1));
    }
    return generateIdentifier(schema, `${pluralize.singular(this.resource.name)}-${this.made}`);
  }

  private withIdentifierOf(record: Fields, source: Fields): Fields {
    const { identifier } = this.resource;
    return identifier.recognized ? (place(valueAt(source, identifier.at), identifier.at, record) as Fields) : record;
  }

  private unwrap(body: Fields, { requestBody }: Operation): { given: Fields; accepted: string[] } {
    const accepted = (requestBody?.form.properties ?? {}) as Record<string, Schema>;
    const [wrapper] = this.resource.recordAt ?? [];
    const wrapped = wrapper !== undefined && !this.fields.some(([name]) => name === wrapper) ? body[wrapper] : undefined;
    if (isObject(wrapped)) return { given: wrapped, accepted: Object.keys(accepted[wrapper]?.properties ?? {}) };
    return { given: body, accepted: Object.keys(accepted) };
  }
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
