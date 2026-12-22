import type { Action, Api, Resource } from 'openapi-rest-admin';
import { answerAction } from './answerAction';
import { answerContent } from './answerContent';
import { answerList, notApplied } from './answerList';
import { Collection } from './Collection';
import { type Fields, isObject, place } from './places';
import { readBody } from './readBody';
import { findRoute, isListedByPlace, placeOfRecord, type Route } from './routes';

const refuse = (status: number, message: string) => Response.json({ message }, { status });
const nothing = () => new Response(null, { status: 204 });

export type OnNotApplied = (resource: string, names: string[]) => void;

export function simulate(api: Api, onNotApplied: OnNotApplied = () => undefined): (request: Request) => Promise<Response> {
  const collections = new Map<string, Collection>();
  const absent = new Set<string>();

  const collectionAt = (resource: Resource, values: Record<string, string>) => {
    const key = JSON.stringify([resource.id, Object.values(values)]);
    if (!collections.has(key)) collections.set(key, new Collection(resource, values, key));
    return collections.get(key)!;
  };
  const locate = (resource: Resource, route: Route) => {
    const { collectionValues, identifier } = isListedByPlace(resource) ? placeOfRecord(resource, route) : { ...placeOfRecord(resource, route), collectionValues: {} };
    const opened = [...collections.values()].filter((collection) => collection.resource === resource);
    const own = () => (collectionValues ? collectionAt(resource, collectionValues) : (opened[0] ?? collectionAt(resource, {})));
    const find = (body: Fields) => {
      const candidates = collectionValues || opened.length === 0 ? [own()] : opened;
      const wanted = identifier ?? candidates[0].identifierIn(body, route.operation);
      const collection = candidates.find((candidate) => candidate.find(wanted));
      return collection ? { collection, record: collection.find(wanted)! } : refuse(404, describeMissing(resource, wanted, own()));
    };
    return { own, find };
  };

  const act = async (route: Route, { action, resource }: { action: Action; resource?: Resource }, request: Request) => {
    const sent = request.body ? await readBody(request, route.operation) : undefined;
    const input = { action, resource, sent, url: new URL(request.url), values: route.values };
    if (!resource) return answerAction(input);
    const { own, find } = locate(resource, route);
    if (resource.kind === 'object') return answerAction({ ...input, collection: own(), record: own().only });
    if (!action.onRecord) return answerAction({ ...input, collection: own() });
    const found = find({});
    return found instanceof Response ? found : answerAction({ ...input, ...found });
  };

  const answerRequest = async (request: Request, url: URL) => {
    const call = `${request.method} ${url.pathname}`;
    const route = findRoute(api, request.method, url.pathname);
    if (!route) return refuse(404, `The document has no operation ${call}.`);
    const { operation, resource, role } = route;
    if (!resource || !role) {
      const started = findAction(api, route);
      return started ? act(route, started, request) : refuse(501, `${call} is not simulated, because the admin does not offer it.`);
    }

    if (resource.kind === 'content') {
      if (absent.has(url.pathname)) return refuse(404, `${resource.title}: there is nothing here now.`);
      return resource.content === 'yes-or-no' ? nothing() : answerContent(operation, url, resource.name);
    }

    const { own, find } = locate(resource, route);
    if (role === 'list') {
      onNotApplied(resource.id, notApplied(resource, url.searchParams));
      return answerList(resource, own(), url);
    }

    const sent = request.body ? await readBody(request, operation) : {};
    const body = isObject(sent) ? sent : {};
    const answer = (record: unknown) => {
      const status = Number(operation.response?.status);
      return Response.json(place(record, resource.recordAt ?? []), { status: status || (role === 'create' ? 201 : 200) });
    };
    if (resource.kind === 'object') {
      const object = own();
      const { create, replace } = resource.operations;
      if (role === 'delete') {
        if (create ?? replace) object.delete(object.records);
        else object.reset();
        return nothing();
      }
      if (object.only) return answer(role === 'read' ? object.only : object.change(object.only, body, operation));
      const creates = role === 'create' || (role === 'replace' && !create);
      return creates ? answer(object.createOnly(body, operation)) : refuse(404, `${resource.title}: there is nothing here now.`);
    }
    if (role === 'create') {
      const created = own().create(body, operation);
      return created ? answer(created) : refuse(409, `This ${resource.name} record already exists.`);
    }

    const found = find(body);
    if (found instanceof Response) return found;
    const { collection, record } = found;
    if (role === 'read') return answer(record);
    if (role === 'delete') {
      collection.delete([record]);
      return nothing();
    }
    const changed = collection.change(record, body, operation);
    return changed ? answer(changed) : refuse(409, `This ${resource.name} record already exists.`);
  };

  return async (request) => {
    const url = new URL(request.url);
    const response = await answerRequest(request, url);
    if (response.ok && request.method === 'DELETE') absent.add(url.pathname);
    if (response.ok && ['PUT', 'POST'].includes(request.method)) absent.delete(url.pathname);
    return response;
  };
}

function findAction(api: Api, { operation }: Route): { action: Action; resource?: Resource } | undefined {
  const all = [...api.resources.flatMap((resource) => resource.actions.map((action) => ({ action, resource }))), ...api.groups.flatMap(({ actions }) => actions.map((action) => ({ action })))];
  return all.find(({ action }) => action.operation === operation);
}

function describeMissing({ name, operations, identifier }: Resource, wanted: string | undefined, collection: Collection): string {
  const known = operations.list && identifier.recognized ? [] : collection.someIdentifiers;
  const others = known.length > 0 ? ` It has ${known.join(', ')}.` : '';
  return `${name} has no record ${wanted}.${others} Simulated data starts over when the page is reloaded.`;
}
