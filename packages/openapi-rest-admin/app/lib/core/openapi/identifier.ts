import { isSameNoun, joined, nounOf, wordsOf } from './addresses';
import type { SchemaReader } from './SchemaReader';
import type { ApiParameter, Identifier, Schema } from './types';

const VALUE_TYPES = ['string', 'integer', 'number'];
const METADATA_FIELD = 'metadata';
const FIELD_NAME = /^\w/;

export function identifyRecords(reader: SchemaReader, record: Schema, name: string, parameter: ApiParameter | undefined): Identifier {
  if (!parameter) {
    return { recognized: false, reason: 'no-record-address', message: 'The document has no address for a single record.' };
  }
  const values = valuesOf(reader, record);
  const field = Object.keys(values)
    .sort((a, b) => joined(b).length - joined(a).length)
    .find((candidate) => names(parameter, candidate, values[candidate], name));
  if (field) return { recognized: true, at: [field], parameter: parameter.name };

  const metadata = record.properties?.[METADATA_FIELD];
  const metadataField = Object.keys(metadata ? valuesOf(reader, reader.readRecord(metadata)) : {}).find(
    (candidate) => joined(candidate) === joined(parameter.name),
  );
  if (metadataField) return { recognized: true, at: [METADATA_FIELD, metadataField], parameter: parameter.name };

  return {
    recognized: false,
    reason: 'no-matching-field',
    message: `No field of the record matches the address parameter "${parameter.name}".`,
    parameter: parameter.name,
  };
}

function valuesOf(reader: SchemaReader, record: Schema): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(record.properties ?? {})
      .filter(([name]) => FIELD_NAME.test(name))
      .map(([name, property]) => [name, reader.read(property).type] as const)
      .filter(([, type]) => !type || VALUE_TYPES.includes(type)),
  );
}

function names(parameter: ApiParameter, field: string, type: string | undefined, resource: string): boolean {
  const wanted = joined(parameter.name);
  const offered = joined(field);
  const noun = nounOf(resource);
  const plainNoun = noun.join('');
  if (wanted === offered || plainNoun + wanted === offered || plainNoun + offered === wanted) return true;
  if (offered === 'id' && isSameNoun(nounOf(parameter.name), noun)) {
    return !type || !parameter.schema.type || type === parameter.schema.type;
  }
  const words = wordsOf(parameter.name);
  const split = words.findIndex((_, index) => index > 0 && words.slice(index).join('') === offered);
  return split > 0 && isSameNoun(nounOf(words.slice(0, split).join(' ')), noun);
}
