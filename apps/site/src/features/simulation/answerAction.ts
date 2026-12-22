import type { Action, Resource, Schema } from 'openapi-rest-admin';
import { answerContent } from './answerContent';
import { notApplied, select } from './answerList';
import type { Collection } from './Collection';
import { type Fields, isObject, place, schemaAt } from './places';

interface StartedAction {
  action: Action;
  resource?: Resource;
  collection?: Collection;
  record?: Fields;
  sent: unknown;
  url: URL;
  values: Record<string, string>;
}

const HAS_NO_BODY = [204, 205];

export function answerAction(started: StartedAction): Response {
  const { action: { operation, name, onRecord, reachesAll }, resource, collection, record, sent, url, values } = started;
  const isOnList = resource?.kind === 'records' && !onRecord && collection !== undefined;
  if (isOnList && operation.method === 'PUT' && isRightBelow(resource, operation.path)) collection.addNamed(Object.values(values).at(-1)!);
  if (isOnList && isAtOwnAddress(resource, operation.path)) {
    if (operation.method === 'DELETE') {
      const names = notApplied(resource, url.searchParams);
      if (names.length > 0) return Response.json({ message: `Simulated data does not apply ${names.join(', ')}, so nothing was deleted.` }, { status: 501 });
      const removed = narrowed(collection, resource, sent, url);
      if (reachesAll || removed.length < collection.records.length) collection.delete(removed);
    }
    if (operation.method === 'PUT' && reachesAll) collection.replaceAll(listIn(sent), operation);
    if (operation.method === 'PUT' && !reachesAll) collection.changeNamed(listIn(sent), operation);
  }
  const { response, answersWith } = operation;
  if (!response && answersWith !== 'redirect') return new Response(null, { status: 204 });
  if (response && HAS_NO_BODY.includes(Number(response.status))) return new Response(null, { status: Number(response.status) });
  if (response && resource && collection && record && answersWithRecord(resource, response.content)) {
    const changed = isObject(sent) ? collection.change(record, sent, operation) : record;
    return Response.json(place(changed ?? record, resource.recordAt ?? []), { status: Number(response.status) || 200 });
  }
  return answerContent(operation, url, name);
}

const shapeOf = (path: string) => path.replace(/\?.*$/, '').replace(/\{[^{}]+\}/g, '{}').replace(/\/$/, '');

const isAtOwnAddress = ({ id }: Resource, path: string) => shapeOf(id) === shapeOf(path);

const isRightBelow = ({ id }: Resource, path: string) => shapeOf(path) === `${shapeOf(id)}/{}`;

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
