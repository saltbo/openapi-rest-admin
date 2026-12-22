import { isUnder, type OperationRole, recordParametersOf, type Resource, type ResourceAction } from './openapi';
import { PathParamResolver } from './PathParamResolver';

export function prepareRequest(resource: Resource, use: OperationRole | ResourceAction, page: string, record?: any) {
  const { operation, query } =
    typeof use === 'string' ? { operation: resource.operations[use], query: resource.query[use] ?? {} } : use;
  if (!operation) throw new Error(`Resource '${resource.id}' has no ${use} operation`);
  const pageAddress = isUnder(operation.path, resource.id) ? operation.path : (resource.recordAddress ?? resource.id);
  const pathParams = PathParamResolver.extractPathParams(page, pageAddress);
  if (record) {
    for (const parameter of recordParametersOf(resource.id, operation.path)) pathParams[parameter] = identifierOf(resource, record);
  }
  return { operation, options: { pathParams, query } };
}

export function recordPage(resource: Resource, page: string, record: any): string {
  if (!resource.recordAddress) throw new Error(`Resource '${resource.id}' has no operation that reads one record`);
  const [parameter] = recordParametersOf(resource.id, resource.recordAddress);
  return PathParamResolver.buildPath(resource.recordAddress, {
    ...PathParamResolver.extractPathParams(page, resource.recordAddress),
    [parameter]: identifierOf(resource, record),
  });
}

function identifierOf({ id, identifier }: Resource, record: any): string {
  if (!identifier.recognized) throw new Error(`Resource '${id}': ${identifier.message}`);
  const value = identifier.at.reduce((node, field) => node?.[field], record);
  if (value === undefined || value === null) {
    throw new Error(`Resource '${id}': the record has no value for '${identifier.at.join('.')}'`);
  }
  return String(value);
}
