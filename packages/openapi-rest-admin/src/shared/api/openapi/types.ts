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
  style?: ParameterStyle;
  explode?: boolean;
  allowReserved?: boolean;
  mediaType?: string;
}

export type ParameterStyle = 'matrix' | 'label' | 'simple' | 'form' | 'spaceDelimited' | 'pipeDelimited' | 'deepObject';

export interface ApiBody {
  mediaType: string;
  schema: SchemaSource;
  example?: unknown;
}

export interface FieldEncoding {
  contentType?: string;
  style?: ParameterStyle;
  explode?: boolean;
  allowReserved?: boolean;
}

export interface ApiRequestBody extends ApiBody {
  required: boolean;
  encoding: Record<string, FieldEncoding>;
  readonly form: Schema;
}

export interface ServerVariable {
  default?: string;
  enum?: string[];
  description?: string;
}

export interface ApiServer {
  url: string;
  description?: string;
  variables: Record<string, ServerVariable>;
}

export type SecurityScheme =
  | { type: 'apiKey'; in: 'header' | 'query' | 'cookie'; parameter: string; description?: string }
  | { type: 'basic'; description?: string }
  | { type: 'bearer'; description?: string }
  | { type: 'oauth'; description?: string }
  | { type: 'unsupported'; declared: string; description?: string };

export interface ApiOperation {
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  parameters: ApiParameter[];
  requestBody?: ApiRequestBody;
  response?: ApiBody & { status: string; readonly content: Schema };
  answersWith?: 'nothing' | 'redirect';
  headers?: Record<string, string>;
  servers?: ApiServer[];
  security?: string[][];
}

export interface ApiModel {
  title: string;
  version: string;
  description?: string;
  specVersion: string;
  servers: string[];
  serverChoices: ApiServer[];
  securitySchemes: Record<string, SecurityScheme>;
  pathCount: number;
  operations: ApiOperation[];
}

export type OperationRole = 'list' | 'create' | 'read' | 'replace' | 'update' | 'delete';

export type Identifier =
  | { recognized: true; at: string[]; parameter: string }
  | { recognized: false; reason: 'no-record-address' | 'no-matching-field' | 'single-object'; message: string; parameter?: string };

interface PagingFields {
  isDeclared?: true;
  sizeParameter?: string;
  totalAt?: string[];
  nextAt?: string[];
  moreAt?: string[];
}

export type Pagination = PagingFields &
  (
    | { style: 'page'; parameter: string; startsAtZero?: true }
    | { style: 'offset'; parameter: string }
    | { style: 'cursor'; parameter: string }
    | { style: 'none' }
  );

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
  asks: string[];
  reachesAll?: boolean;
}

export interface ActionGroup {
  tag: string;
  actions: ResourceAction[];
}

export type ResourceKind = 'records' | 'object' | 'content';

export type ContentForm = 'text' | 'value' | 'file' | 'yes-or-no' | 'unknown';

export type Operations = Partial<Record<OperationRole, ApiOperation>>;

export interface Resource {
  id: string;
  kind: ResourceKind;
  name: string;
  title: string;
  parent: Resource | null;
  children: Resource[];
  missingParameters: string[];
  tags: string[];
  comesFirst?: boolean;
  operations: Operations;
  query: Partial<Record<OperationRole, QueryValues>>;
  actions: ResourceAction[];
  recordAddress: string | null;
  fields: RecordField[];
  hiddenFields: string[];
  columns?: string[][];
  requiredFields?: string[][];
  readonly schema: Schema;
  identifier: Identifier;
  listAt: string[];
  recordAt: string[] | null;
  pagination: Pagination;
  valueField?: string;
  content?: ContentForm;
}

export type ListedResource = Resource & { operations: { list: ApiOperation } };

export const hasList = (resource: Resource): resource is ListedResource => resource.operations.list !== undefined;

export type UnassignedReason =
  | 'method-outside-conventions'
  | 'list-unclear'
  | 'endless-answer'
  | 'address-already-taken'
  | 'left-out';

export interface Refusal {
  reason: UnassignedReason;
  message: string;
}

export interface UnassignedOperation extends Refusal {
  operation: ApiOperation;
}

export interface ResourceMap {
  resources: Resource[];
  groups: ActionGroup[];
  unassigned: UnassignedOperation[];
  unusedRules: DocumentProblem[];
}
