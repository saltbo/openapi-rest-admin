/** The name of a field, or the names on the way to it. An empty array is the whole response. */
export type FieldPlace = string | string[];

/** Values of query parameters, sent when no other value is chosen. */
export type QueryValues = Record<string, string | number | boolean | (string | number | boolean)[]>;

/** A method and an address as the document writes them, such as "GET /pet/findByStatus", alone or with query values. */
export type OperationRule = string | { operation: string; query?: QueryValues } | { operation?: string; query: QueryValues };

/** An operation is left out for an action that the conventions give, to change its title, which is what the admin calls it, its query values, or whether it reaches all records. */
export type ActionRule =
  | (ActionSettings & { operation: string })
  | (ActionSettings & { title: string })
  | (ActionSettings & { query: QueryValues })
  | (ActionSettings & { reachesAll: boolean });

interface ActionSettings {
  operation?: string;
  title?: string;
  query?: QueryValues;
  /** Whether the action replaces or deletes a whole list. The admin asks a person to type the name of the list before it runs one. */
  reachesAll?: boolean;
}

export type PaginationRule = PagedRule | UnpagedRule;

interface PagedRule extends PagingPlaces {
  style: 'page' | 'offset' | 'cursor';
  /** The query parameter that takes the page, the offset, or the cursor. */
  parameter: string;
}

interface UnpagedRule extends PagingPlaces {
  style: 'none';
  parameter?: string;
}

interface PagingPlaces {
  /** The query parameter that takes the number of records. */
  sizeParameter?: string;
  /** Where the number of all records is in the response. */
  totalAt?: FieldPlace;
  /** Where the next cursor is in the response. */
  nextAt?: FieldPlace;
}

export interface SharedRules {
  /** The field whose value stands for a record in its address. */
  identifier?: FieldPlace;
  /** Where the records are in the response of the list. */
  listAt?: FieldPlace;
  /** Where the record is in the response that reads one. */
  recordAt?: FieldPlace;
  pagination?: PaginationRule;
  fields?: FieldRules;
}

export interface FieldRules {
  /** The fields that come first. */
  order?: string[];
  /** The fields that are not shown. */
  hide?: string[];
  /** The columns of the table, after the one that identifies the record. A field inside an object is named by the way to it. */
  columns?: FieldPlace[];
  /** The fields that a new record needs, although the document does not say so. */
  required?: FieldPlace[];
}

/** Rules for every resource they fit. */
export interface DefaultRules extends SharedRules {
  /** What POST on the address of a record or of a single object does. */
  postToRecord?: 'update' | 'replace';
  query?: QueryValues;
}

/** Rules for one resource, which win over the default rules. */
export interface ResourceRules extends SharedRules {
  /** What the admin calls the resource. */
  title?: string;
  /** Leaves the resource out of the admin, for the reason that is given here and shown to a person. false shows a resource that the document itself hides. */
  hidden?: string | false;
  /** The conventions give the operations that are not named here. null says that the resource has none. A resource without a list is opened by the identifier of a record, or is a single object when its read operation asks for no record. */
  operations?: {
    list?: OperationRule | null;
    create?: OperationRule | null;
    read?: OperationRule | null;
    replace?: OperationRule | null;
    update?: OperationRule | null;
    delete?: OperationRule | null;
  };
  /** null leaves out an action that the conventions give, named by the last word of its address. */
  actions?: Record<string, ActionRule | null>;
}

/** A way to authenticate, written as OpenAPI writes a security scheme. */
export type SecuritySchemeRule =
  | { type: 'apiKey'; in: 'header' | 'query' | 'cookie'; name: string; description?: string }
  | { type: 'http'; scheme: 'basic' | 'bearer'; description?: string };

/** Says how an API departs from the conventions. adapter.schema.json describes the same format. */
export interface Adapter {
  $schema?: string;
  version: 1;
  /** Security schemes beside those of the document. One with the name of a scheme in the document replaces it, and null leaves that one out. */
  securitySchemes?: Record<string, SecuritySchemeRule | null>;
  /** The addresses of the resources that come before the others, in this order. */
  first?: string[];
  /** The addresses whose operations the admin leaves out, each with the reason that a person is shown. In an address, * stands for any text, as in "/api/watch/*". */
  leaveOut?: Record<string, string>;
  /** Headers that operations need and the document leaves out, by address, in which * stands for any text. Everyone who reads the adapter sees them, so a header that carries a credential is refused. */
  headers?: Record<string, Record<string, string>>;
  defaults?: DefaultRules;
  /** Rules by the address of the resource. */
  resources?: Record<string, ResourceRules>;
}

/** An operation as the API document describes it. */
export interface HookedOperation {
  method: string;
  path: string;
  operationId?: string;
}

export interface RequestHooks {
  /** Gets each request to the API, credentials included, and returns the one to send. One with credentials is not sent to another origin. */
  beforeRequest?: (request: Request, operation: HookedOperation) => Request | Promise<Request>;
  /** Gets each response, also a failed one, and returns the one to read. */
  afterResponse?: (response: Response, operation: HookedOperation) => Response | Promise<Response>;
}
