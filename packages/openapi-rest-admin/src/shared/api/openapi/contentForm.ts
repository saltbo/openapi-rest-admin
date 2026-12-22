import { JSON_MEDIA_TYPE } from './readApi';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, ContentForm } from './types';

const EVENTS = /^text\/event-stream/i;

export function contentFormOf({ response, answersWith }: ApiOperation, reader: SchemaReader): ContentForm | 'endless' {
  if (answersWith) return answersWith === 'nothing' ? 'yes-or-no' : 'file';
  if (!response) return 'unknown';
  if (EVENTS.test(response.mediaType)) return 'endless';
  const schema = reader.readRecord(response.schema);
  if (schema.format === 'binary') return 'file';
  if (!JSON_MEDIA_TYPE.test(response.mediaType)) return 'text';
  const isDescribed = Object.keys(schema).some((keyword) => !['description', 'title', 'example', 'nullable'].includes(keyword));
  return isDescribed && !response.mediaType.includes('*') ? 'value' : 'unknown';
}
