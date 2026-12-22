import { isUnder, type OperationRole, recordParametersOf, type Resource, type ResourceAction } from './openapi';
import { PathParamResolver } from './PathParamResolver';

export function prepareRequest(resource: Resource | undefined, use: OperationRole | ResourceAction, page: string, record?: any) {
  if (!resource) {
    if (typeof use === 'string') throw new Error(`Only a resource has a ${use} operation`);
    return { operation: use.operation, options: { path: {}, preset: use.query } };
  }
  const { operation, query, asks, onRecord } =
    typeof use === 'string' ? { operation: resource.operations[use], query: resource.query[use] ?? {}, asks: [] as string[], onRecord: true } : use;
  if (!operation) throw new Error(`Resource '${resource.id}' has no ${use} operation`);
  const pageAddresses = isUnder(operation.path, resource.id) ? [operation.path] : [resource.id, resource.recordAddress ?? resource.id];
  const path: Record<string, string> = Object.assign({}, ...pageAddresses.map((address) => PathParamResolver.extractPathParams(page, address)));
  const opened = openedRecordOf(resource, page);
  if (onRecord && (opened !== undefined || record)) {
    for (const parameter of recordParametersOf(resource.id, operation.path).filter((name) => !asks.includes(name))) path[parameter] = opened ?? identifierOf(resource, record);
  }
  return { operation, options: { path, preset: query } };
}

export function openedRecordOf({ id, recordAddress }: Resource, page: string): string | undefined {
  if (!recordAddress) return undefined;
  return PathParamResolver.extractPathParams(page, recordAddress)[recordParametersOf(id, recordAddress)[0]];
}

export function pageUnder(child: Resource, page: string): string {
  const { id, parent } = child;
  const opened = parent && openedRecordOf(parent, page);
  const [parameter] = parent ? recordParametersOf(parent.id, id) : [];
  return PathParamResolver.buildPath(id, { ...PathParamResolver.extractPathParams(page, id), ...(opened && parameter && { [parameter]: opened }) });
}

export function parentRecordOf({ id, parent }: Resource, page: string): { name: string; page: string } | undefined {
  if (!parent?.recordAddress) return undefined;
  const [parameter] = recordParametersOf(parent.id, id);
  const name = PathParamResolver.extractPathParams(page, id)[parameter];
  return name === undefined || name === `{${parameter}}` ? undefined : { name, page: recordPageOf(parent, page, name) };
}

export function recordPage(resource: Resource, page: string, record: any): string {
  return recordPageOf(resource, page, identifierOf(resource, record));
}

export function recordPageOf(resource: Resource, page: string, identifier: string): string {
  if (!resource.recordAddress) throw new Error(`Resource '${resource.id}' has no operation that reads one record`);
  const [parameter] = recordParametersOf(resource.id, resource.recordAddress);
  return PathParamResolver.buildPath(resource.recordAddress, {
    ...PathParamResolver.extractPathParams(page, resource.recordAddress),
    [parameter]: identifier,
  });
}

export function identifierOf({ id, identifier }: Resource, record: any): string {
  if (!identifier.recognized) throw new Error(`Resource '${id}': ${identifier.message}`);
  const value = identifier.at.reduce((node, field) => node?.[field], record);
  if (value === undefined || value === null) {
    throw new Error(`Resource '${id}': the record has no value for '${identifier.at.join('.')}'`);
  }
  return String(value);
}
