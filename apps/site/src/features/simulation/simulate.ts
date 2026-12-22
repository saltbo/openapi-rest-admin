import type { Api, Resource } from 'openapi-rest-admin';
import { answerList } from './answerList';
import { Collection } from './Collection';
import { place } from './places';
import { readBody } from './readBody';
import { findRoute, isListedByPlace, placeOfRecord } from './routes';

const ONLY = '';

const refuse = (status: number, message: string) => Response.json({ message }, { status });

export function simulate(api: Api): (request: Request) => Promise<Response> {
  const collections = new Map<string, Collection>();

  const collectionAt = (resource: Resource, values: Record<string, string>) => {
    const key = JSON.stringify([resource.id, Object.values(values)]);
    if (!collections.has(key)) collections.set(key, new Collection(resource, values, key));
    return collections.get(key)!;
  };
  const openedCollectionsOf = (resource: Resource) => [...collections.values()].filter((collection) => collection.resource === resource);

  return async (request) => {
    const url = new URL(request.url);
    const call = `${request.method} ${url.pathname}`;
    const route = findRoute(api, request.method, url.pathname);
    if (!route) return refuse(404, `The document has no operation ${call}.`);
    const { operation, resource, role } = route;
    const action = api.resources.flatMap((candidate) => candidate.actions).find((candidate) => candidate.operation === operation);
    if (action && !role) return refuse(501, `${action.title} is not simulated. Simulated data can only be listed, opened, added, changed, and deleted.`);
    if (!resource || !role) return refuse(501, `Simulated data can be listed, opened, added, changed, and deleted. ${call} is not simulated.`);

    const { collectionValues, identifier: addressed } = isListedByPlace(resource) ? placeOfRecord(resource, route) : { ...placeOfRecord(resource, route), collectionValues: {} };
    const ownCollection = () => (collectionValues ? collectionAt(resource, collectionValues) : (openedCollectionsOf(resource)[0] ?? collectionAt(resource, {})));
    if (role === 'list') return answerList(resource, ownCollection(), url);

    const body = request.body ? await readBody(request, operation) : {};
    const answer = (record: unknown) => {
      const status = Number(operation.response?.status);
      return Response.json(place(record, resource.recordAt ?? []), { status: status || (role === 'create' ? 201 : 200) });
    };
    if (resource.kind === 'object') {
      const object = ownCollection();
      const { create, replace, update } = resource.operations;
      const current = object.find(ONLY);
      if (role === 'read') return current ? answer(current) : refuse(404, `${resource.title}: there is nothing here now.`);
      if (role !== 'delete') return answer(current ? object.change(ONLY, body, operation) : object.createAt(ONLY, body, operation));
      if (create ?? replace ?? update) object.delete(ONLY);
      else object.reset(ONLY);
      return new Response(null, { status: 204 });
    }
    if (role === 'create') {
      const created = ownCollection().create(body, operation);
      return created ? answer(created) : refuse(409, `This ${resource.name} record already exists.`);
    }

    const candidates = collectionValues ? [collectionAt(resource, collectionValues)] : openedCollectionsOf(resource);
    const identifier = addressed ?? candidates[0]?.identifierIn(body, operation);
    const collection = candidates.find((candidate) => candidate.find(identifier));
    if (!collection) return refuse(404, describeMissing(resource, identifier, collectionValues && ownCollection()));
    if (role === 'read') return answer(collection.find(identifier));
    if (role === 'delete') {
      collection.delete(identifier);
      return new Response(null, { status: 204 });
    }
    const changed = collection.change(identifier, body, operation);
    return changed ? answer(changed) : refuse(409, `This ${resource.name} record already exists.`);
  };
}

function describeMissing({ name, operations }: Resource, identifier: string | undefined, collection: Collection | undefined): string {
  const known = operations.list ? [] : (collection?.someIdentifiers ?? []);
  const others = known.length > 0 ? ` It has ${known.join(', ')}.` : '';
  return `${name} has no record ${identifier}.${others} Simulated data starts over when the page is reloaded.`;
}
