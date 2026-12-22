import type { OpenAPIV3 } from 'openapi-types';
import type { QueryValues } from '../../../../adapter.d.ts';

export type Schema = OpenAPIV3.SchemaObject;
export type SchemaSource = Schema | OpenAPIV3.ReferenceObject;

export interface DocumentProblem {
  at: string;
  message: string;
}

export interface ApiParameter {
  name: string;
  in: 'path' | 'query' | 'querystring' | 'header' | 'cookie';
  required: boolean;
  description?: string;
  schema: Schema;
}

export interface ApiBody {
  mediaType: string;
  schema: SchemaSource;
}

export interface ApiOperation {
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  parameters: ApiParameter[];
  requestBody?: ApiBody & { required: boolean };
  response?: ApiBody & { status: string };
}

export interface ApiModel {
  title: string;
  version: string;
  description?: string;
  specVersion: string;
  servers: string[];
  pathCount: number;
  operations: ApiOperation[];
}

export type OperationRole = 'list' | 'create' | 'read' | 'replace' | 'update' | 'delete';

export type Identifier =
  | { recognized: true; at: string[]; parameter: string }
  | { recognized: false; reason: 'no-record-address' | 'no-matching-field'; message: string; parameter?: string };

export type Pagination =
  | { style: 'page'; parameter: string; sizeParameter?: string; totalAt?: string[] }
  | { style: 'offset'; parameter: string; sizeParameter?: string; totalAt?: string[] }
  | { style: 'cursor'; parameter: string; sizeParameter?: string; totalAt?: string[]; nextAt?: string[] }
  | { style: 'none'; sizeParameter?: string; totalAt?: string[] };

export interface RecordField {
  name: string;
  schema: Schema;
  required: boolean;
}

export interface ResourceAction {
  name: string;
  title: string;
  operation: ApiOperation;
  query: QueryValues;
  onRecord: boolean;
}

export interface Resource {
  id: string;
  name: string;
  parent: Resource | null;
  children: Resource[];
  missingParameters: string[];
  tags: string[];
  operations: { list: ApiOperation } & Partial<Record<OperationRole, ApiOperation>>;
  query: Partial<Record<OperationRole, QueryValues>>;
  actions: ResourceAction[];
  recordAddress: string | null;
  fields: RecordField[];
  readonly schema: Schema;
  identifier: Identifier;
  takesIdentifier: boolean;
  listAt: string[];
  recordAt: string[] | null;
  pagination: Pagination;
}

export type UnassignedReason =
  | 'method-outside-conventions'
  | 'response-not-described'
  | 'not-a-list'
  | 'list-unclear'
  | 'records-without-fields'
  | 'not-a-record'
  | 'no-list'
  | 'list-not-recognized'
  | 'acts-on-whole-collection'
  | 'posts-to-a-record'
  | 'neither-collection-nor-record'
  | 'address-already-taken'
  | 'hidden'
  | 'left-out';

export interface UnassignedOperation {
  operation: ApiOperation;
  reason: UnassignedReason;
  message: string;
}

export interface ResourceMap {
  resources: Resource[];
  unassigned: UnassignedOperation[];
}
