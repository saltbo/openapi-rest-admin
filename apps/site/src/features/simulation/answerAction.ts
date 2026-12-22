import type { Action, Resource, Schema } from 'openapi-rest-admin';
import { select } from './answerList';
import type { Collection } from './Collection';
import { generate, startSeries } from './generate';
import { type Fields, isObject, place, schemaAt } from './places';

interface StartedAction {
  action: Action;
  resource?: Resource;
  collection?: Collection;
  record?: Fields;
  sent: unknown;
  url: URL;
}

const HAS_NO_BODY = [204, 205, 304];

export function answerAction(started: StartedAction): Response {
  const { action: { operation, name, onRecord, reachesAll }, resource, collection, record, sent, url } = started;
  const isOnList = resource?.kind === 'records' && !onRecord && collection !== undefined;
  if (isOnList && isAtOwnAddress(resource, operation.path)) {
    if (operation.method === 'DELETE') {
      const removed = narrowed(collection, resource, sent, url);
      if (reachesAll || removed.length < collection.records.length) collection.delete(removed);
    }
    if (operation.method === 'PUT' && reachesAll) collection.replaceAll(listIn(sent), operation);
    if (operation.method === 'PUT' && !reachesAll) collection.changeNamed(listIn(sent), operation);
  }
  const { response } = operation;
  const status = Number(response?.status) || 200;
  if (!response || HAS_NO_BODY.includes(status)) return new Response(null, { status: response ? status : 204 });
  if (resource && collection && record && answersWithRecord(resource, response.content)) {
    const changed = isObject(sent) ? collection.change(record, sent, operation) : record;
    return Response.json(place(changed ?? record, resource.recordAt ?? []), { status });
  }
  startSeries(`${operation.method} ${url.pathname}`);
  return Response.json(generate(response.content, { name, owner: name, example: response.example, isExample: response.example !== undefined }) ?? {}, { status });
}

const shapeOf = (path: string) => path.replace(/\?.*$/, '').replace(/\{[^{}]+\}/g, '{}').replace(/\/$/, '');

const isAtOwnAddress = ({ id }: Resource, path: string) => shapeOf(id) === shapeOf(path);

function narrowed(collection: Collection, resource: Resource, sent: unknown, url: URL): Fields[] {
  const named = textsIn(sent);
  const selected = resource.operations.list ? select(resource, collection, url.searchParams) : collection.records;
  return named.length === 0 ? selected : selected.filter((record) => Object.values(record).some((value) => named.includes(String(value))));
}

function textsIn(value: unknown): string[] {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(textsIn) : [];
}

function listIn(sent: unknown): unknown[] {
  if (Array.isArray(sent)) return sent;
  return isObject(sent) ? (Object.values(sent).find((value) => Array.isArray(value)) as unknown[] | undefined) ?? [] : [];
}

function answersWithRecord({ schema, recordAt }: Resource, content: Schema): boolean {
  const known = Object.keys(schema.properties ?? {});
  const answered = Object.keys(schemaAt(content, recordAt ?? [])?.properties ?? {});
  return known.length > 0 && answered.filter((name) => known.includes(name)).length > Math.max(known.length, answered.length) / 2;
}
