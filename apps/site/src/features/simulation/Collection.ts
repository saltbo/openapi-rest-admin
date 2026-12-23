import type { Operation, Parameter, Resource, Schema } from 'openapi-rest-admin';
import pluralize from 'pluralize';
import { fit } from './fit';
import { type Fields, isObject, place, schemaAt, valueAt } from './places';
import { generate, generateIdentifier, generateMap, startSeries } from './generate';

const FIRST_RECORDS = 24;
const EVERY_THIRD = 3;
const NAMES_OF_THE_PARENT = ['id', 'name'];

export class Collection {
  records: Fields[] = [];
  private made = 0;
  private readonly assigned = new WeakMap<Fields, string>();
  private readonly parameter?: Parameter;
  private readonly fields: [string, Schema][];
  private readonly isDescribed: boolean;

  constructor(
    readonly resource: Resource,
    private readonly addressValues: Record<string, string>,
    private readonly key: string,
  ) {
    this.fields = Object.entries(resource.schema.properties ?? {}) as [string, Schema][];
    this.isDescribed = this.fields.length > 0 || resource.schema.additionalProperties !== undefined;
    this.parameter = parameterOfRecord(resource);
    if (resource.kind === 'object') {
      this.reset();
      return;
    }
    for (const example of this.listedExamples()) {
      this.add(this.identifierOf(example) === undefined ? this.withIdentifierOf(example, this.generateRecord()) : example);
    }
    for (let attempt = 0; attempt < 2 * FIRST_RECORDS && this.records.length < FIRST_RECORDS; attempt += 1) this.add(this.generateRecord());
  }

  find(identifier: string | undefined): Fields | undefined {
    return identifier === undefined ? undefined : this.records.find((record) => this.identifierOf(record) === identifier);
  }

  get only(): Fields | undefined {
    return this.records[0];
  }

  get someIdentifiers(): string[] {
    return this.records.slice(0, 3).flatMap((record) => this.identifierOf(record) ?? []);
  }

  identifierOf(record: Fields): string | undefined {
    const { identifier } = this.resource;
    const value = identifier.recognized ? valueAt(record, identifier.at) : this.isDescribed ? this.assigned.get(record) : record.id;
    return value === undefined || value === null ? undefined : String(value);
  }

  identifierIn(body: Fields, operation: Operation): string | undefined {
    return this.identifierOf(this.unwrap(body, operation).given);
  }

  create(body: Fields, operation: Operation): Fields | undefined {
    const { given, accepted } = this.unwrap(body, operation);
    const generated = this.resource.kind === 'object' ? this.generateRecord() : this.generateUnusedRecord();
    const record: Fields = {};
    for (const [name, schema] of this.fields) {
      const fitted = schema.readOnly ? undefined : fit(given[name], schema);
      if (fitted !== undefined) record[name] = fitted;
      else if (given[name] !== undefined && given[name] !== '') record[name] = generated[name];
      else if (!accepted.includes(name) && this.resource.schema.required?.includes(name)) record[name] = schema.nullable ? null : generated[name];
    }
    const addressed = this.withAddress(record);
    const identified = this.identifierOf(addressed) === undefined ? this.withIdentifierOf(addressed, generated) : addressed;
    const wanted = this.identifierOf(identified) ?? this.identifierGivenIn(given);
    if (this.find(wanted)) return undefined;
    this.assign(identified, wanted);
    this.records.unshift(identified);
    return identified;
  }

  createOnly(body: Fields, operation: Operation): Fields {
    this.records = [{}];
    return this.change(this.records[0], body, operation)!;
  }

  replaceAll(items: unknown[], operation: Operation): void {
    this.records = [];
    for (const item of [...items].reverse()) {
      this.create(isObject(item) ? item : { [this.fieldOfValues]: item }, operation);
    }
  }

  addNamed(value: string): void {
    if (this.find(value)) return;
    const record = place(value, [this.fieldOfValues], this.generateUnusedRecord()) as Fields;
    this.assign(record, value);
    this.records.unshift(record);
  }

  changeNamed(items: unknown[], operation: Operation): void {
    for (const given of items) {
      const item = isObject(given) ? given : { [this.fieldOfValues]: given };
      const current = this.find(this.identifierIn(item, operation));
      if (current) this.change(current, item, operation);
      else this.create(item, operation);
    }
  }

  change(current: Fields, body: Fields, operation: Operation): Fields | undefined {
    const { given, accepted } = this.unwrap(body, operation);
    const changed = { ...current };
    for (const [name, schema] of this.fields) {
      const fitted = schema.readOnly ? undefined : fit(given[name], schema);
      if (fitted !== undefined) changed[name] = isObject(fitted) && typeof given[name] === 'boolean' ? { ...(changed[name] as Fields), ...fitted } : fitted;
      else if (given[name] === undefined && operation === this.resource.operations.replace && accepted.includes(name)) delete changed[name];
    }
    if (this.fields.length === 0) Object.assign(changed, given);
    const addressed = this.withAddress(changed);
    const identified = this.identifierOf(addressed) === undefined ? this.withIdentifierOf(addressed, current) : addressed;
    const known = this.assigned.get(current);
    if (known !== undefined) this.assigned.set(identified, known);
    const other = this.find(this.identifierOf(identified));
    if (other && other !== current) return undefined;
    this.records[this.records.indexOf(current)] = identified;
    return identified;
  }

  private get fieldOfValues(): string {
    const { valueField, identifier } = this.resource;
    return valueField ?? (identifier.recognized ? identifier.at[0] : 'name');
  }

  delete(removed: Fields[]): void {
    this.records = this.records.filter((record) => !removed.includes(record));
  }

  reset(): void {
    this.made = 0;
    this.records = [this.generateRecord()];
  }

  addMatching(values: Fields): void {
    for (let count = 0; count < FIRST_RECORDS; count += 1) this.add({ ...this.generateRecord(), ...values });
  }

  private add(record: Fields): void {
    const identifier = this.identifierOf(record);
    if (this.find(identifier) || this.holdsValueOf(record)) return;
    this.assign(record, identifier);
    this.records.push(record);
  }

  private holdsValueOf(record: Fields): boolean {
    const { valueField } = this.resource;
    return valueField !== undefined && this.records.some((other) => other[valueField] === record[valueField]);
  }

  private assign(record: Fields, wanted: string | undefined): void {
    if (this.resource.kind === 'object' || this.resource.identifier.recognized) return;
    let identifier = wanted;
    for (let attempt = this.records.length + 1; identifier === undefined || this.find(identifier); attempt += 1) identifier = String(this.nextIdentifier(this.parameter?.schema, attempt));
    this.assigned.set(record, identifier);
  }

  private identifierGivenIn(given: Fields): string | undefined {
    const [, value] = Object.entries(given).find(([name]) => this.parameter && plain(name) === plain(this.parameter.name)) ?? [];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
  }

  private listedExamples(): Fields[] {
    const { operations, listAt, valueField } = this.resource;
    const listed = valueAt(operations.list?.response?.example, listAt);
    if (!Array.isArray(listed)) return [];
    return valueField === undefined ? listed.filter(isObject) : listed.map((value) => ({ [valueField]: value }));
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
    if (!this.isDescribed && !example && this.resource.kind === 'records') return this.withAddress({ id: this.nextIdentifier(this.parameter?.schema), name: generate({ type: 'string' }, { name: 'name', owner: name, isExample: false }) });
    const isExample = this.made === 1 && this.listedExamples().length === 0;
    const generated = generate(schema, { name, owner: name, example, isExample }) as Fields;
    const record = this.withAddress(this.fields.length === 0 && Object.keys(generated).length === 0 ? generateMap(schema) : isExample ? generated : this.withoutSome(generated));
    if (!identifier.recognized) return record;
    const given = valueAt(example, identifier.at) ?? schemaAt(schema, identifier.at)?.example;
    if (isExample && given !== undefined) return record;
    return place(this.nextIdentifier(schemaAt(schema, identifier.at)), identifier.at, record) as Fields;
  }

  private withoutSome(record: Fields): Fields {
    const nulls = this.fields.filter(([name, { nullable }], index) => nullable && name in record && name !== this.resource.valueField && (this.made + index) % EVERY_THIRD === 0);
    return { ...record, ...Object.fromEntries(nulls.map(([name]) => [name, null])) };
  }

  private nextIdentifier(schema: Schema | undefined, made = this.made): string | number {
    const [variant] = (schema?.type ? undefined : (schema?.oneOf ?? schema?.anyOf)) ?? [];
    if (variant) return this.nextIdentifier(variant as Schema, made);
    if (schema?.enum) return schema.enum[(made - 1) % schema.enum.length];
    if (schema?.type === 'integer' || schema?.type === 'number') {
      const { maximum = Number.POSITIVE_INFINITY } = schema;
      const first = Math.min(Math.max(schema.minimum ?? 1, 1), maximum);
      return first + ((made - 1) % (maximum - first + 1));
    }
    return generateIdentifier(schema, `${pluralize.singular(this.resource.name)}-${made}`);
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

function parameterOfRecord({ id, operations }: Resource): Parameter | undefined {
  const { parameters, path } = operations.read ?? { parameters: [], path: '' };
  const own = parameters.filter(({ in: at, name }) => at === 'path' && path.includes(`{${name}}`));
  return own.find(({ name }) => !id.includes(`{${name}}`));
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
