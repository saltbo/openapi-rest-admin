import type { OpenAPIV3 } from 'openapi-types';
import type { Adapter, QueryValues } from './adapter.js';

/** A schema without references, three levels deep. A deeper object has only its type. */
export type Schema = OpenAPIV3.SchemaObject;

export interface Parameter {
  name: string;
  in: 'path' | 'query' | 'querystring' | 'header' | 'cookie';
  required: boolean;
  style?: string;
  schema: Schema;
}

export interface Server {
  /** A complete address, in which a name in braces is a variable. */
  url: string;
}

/** How a form writes a field, as the document says it. */
export interface FieldEncoding {
  style?: string;
  explode?: boolean;
  allowReserved?: boolean;
}

export interface Operation {
  method: string;
  /** The address as the document writes it, such as "/pet/{petId}", without the server. */
  path: string;
  operationId?: string;
  /** The servers of this operation, when it has its own. */
  servers?: Server[];
  parameters: Parameter[];
  requestBody?: { mediaType: string; readonly form: Schema; encoding: Record<string, FieldEncoding> };
  /** The successful response: its status as the document writes it, the first example the document gives for it, and what it holds. */
  response?: { status: string; mediaType: string; example?: unknown; readonly content: Schema };
  /** Set when a success carries no content, or only the address of the content. */
  answersWith?: 'nothing' | 'redirect';
  /** The headers that the adapter gives. */
  headers?: Record<string, string>;
}

export type Role = 'list' | 'create' | 'read' | 'replace' | 'update' | 'delete';

/** How a list is paged. A place in the response is the names on the way to it. */
export interface Paging {
  style: 'page' | 'offset' | 'cursor' | 'none';
  /** The query parameter that takes the page, the offset, or the cursor. Absent when the style is "none". */
  parameter?: string;
  /** The query parameter that takes the number of records. */
  sizeParameter?: string;
  startsAtZero?: true;
  totalAt?: string[];
  nextAt?: string[];
  /** Where the response says whether there is more. */
  moreAt?: string[];
}

/** Something else that can be done with a resource, with one of its records, or with a part of the API. */
export interface Action {
  /** Unique among the actions of its resource or group. */
  name: string;
  title: string;
  operation: Operation;
  onRecord: boolean;
  /** The values of the address that neither the resource nor the record gives. */
  asks: string[];
  /** Whether it replaces or deletes everything in the list. */
  reachesAll?: boolean;
}

/** The actions of a tag that belong to no resource. */
export interface ActionGroup {
  /** Empty for operations without a tag. */
  tag: string;
  actions: Action[];
}

/** An operation that the admin leaves out, with the reason. */
export interface UnassignedOperation {
  operation: Operation;
  /** A word for the kind of reason, such as "endless-answer". */
  reason: string;
  message: string;
}

/** A rule of the adapter that found nothing in the document. The admin works without it. */
export interface UnusedRule {
  /** The place in the adapter, as a JSON Pointer behind "adapter#" or "document#". */
  at: string;
  message: string;
}

export interface Resource {
  /** The address of the resource, which is unique in the document. */
  id: string;
  /** "records" when the address stands for many records, "object" when it stands for a single one, and "content" when it gives something else. */
  kind: 'records' | 'object' | 'content';
  /** What the address of a "content" gives. "value" is JSON that is neither a list nor an object, and "yes-or-no" is said by the status alone. */
  content?: 'text' | 'value' | 'file' | 'yes-or-no' | 'unknown';
  /** The name under which a list of plain values holds each of them. */
  valueField?: string;
  name: string;
  /** What the admin calls the resource. */
  title: string;
  /** Set when the adapter puts the resource before the others. */
  comesFirst?: boolean;
  /** Without "list", a record is opened by its identifier. */
  operations: Partial<Record<Role, Operation>>;
  actions: Action[];
  /** The query values that the adapter gives to each operation. */
  query: Partial<Record<Role, QueryValues>>;
  /** The fields of a record, or of the single object. */
  readonly schema: Schema;
  /** The places in a record of the columns that the adapter chooses. */
  columns?: string[][];
  /** The places of the fields that a new record needs, as the adapter says. */
  requiredFields?: string[][];
  /** The place in a record of the value that stands for it in its address, when it is recognized. */
  identifier: { recognized: true; at: string[] } | { recognized: false; message: string };
  /** Where the records are in the response of the list. An empty array is the whole response. */
  listAt: string[];
  /** Where the record or the single object is in the response that reads it, when the document describes that response. */
  recordAt: string[] | null;
  pagination: Paging;
}

/** An API as the admin understands it. */
export interface Api {
  title: string;
  version: string;
  serverChoices: Server[];
  operations: Operation[];
  resources: Resource[];
  groups: ActionGroup[];
  unassigned: UnassignedOperation[];
  /** Empty when every rule of the adapter fits the document. */
  unusedRules: UnusedRule[];
}

export interface ReadApiOptions {
  /** An adapter, or the address of a JSON or YAML file that holds one. */
  adapter?: string | Adapter;
  /** Carries the requests for the document and the adapter, in place of the browser's own fetch. */
  fetch?: typeof fetch;
}
