import type { ApiOperation, ApiParameter, Resource } from '../../openapi';
import type { ApiConnection } from './ApiConnection';
import { ApiError, MissingParametersError, readRefusal } from './ApiError';
import { type PagePosition, pageSizeOf, readPage, type ResourcePage, valueAt, writePosition } from './paging';
import { isMissing, type Values, writeBody, writeHeader, writePath, writeQuery } from './serialize';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface ApiRequest {
  path?: Values;
  query?: Values;
  body?: unknown;
  url?: string;
}

export interface ApiAnswer {
  status: number;
  body: unknown;
  link: string | null;
}

const RESERVED_HEADERS = ['accept', 'content-type', 'authorization'];
const JSON_TYPE = /[/+]json\b/i;

export class ApiClient {
  constructor(
    private readonly connection: ApiConnection,
    private readonly fetch: Fetch,
  ) {}

  async list(
    resource: Resource,
    { path, query, position = { page: 1 }, pageSize }: { path?: Values; query?: Values; position?: PagePosition; pageSize: number },
  ): Promise<ResourcePage> {
    const { list } = resource.operations;
    const size = pageSizeOf(resource, pageSize);
    const answer = await this.send(list, {
      path,
      query: { ...query, ...writePosition(resource, position, size) },
      ...('url' in position && { url: position.url }),
    });
    const records = valueAt(answer.body, resource.listAt);
    if (!Array.isArray(records) && records !== null) {
      const place = resource.listAt.join('.');
      throw new ApiError(`The document says that the response has a list${place && ` at "${place}"`}, and it has none.`, { status: answer.status });
    }
    return readPage(resource, position, size, { ...answer, records: records ?? [] });
  }

  async read(resource: Resource, operation: ApiOperation, path: Values): Promise<any> {
    const { body } = await this.send(operation, { path });
    return valueAt(body, resource.recordAt ?? []);
  }

  async send(operation: ApiOperation, request: ApiRequest = {}): Promise<ApiAnswer> {
    const given = this.connection.parametersOf(operation);
    this.requireParameters(operation, { ...given, ...request.query }, request);

    const url = this.addressOf(operation, request, given);
    const attached = this.connection.attachCredentials(operation, url.origin);
    for (const [name, value] of Object.entries(attached.query)) {
      if (url.searchParams.has(name)) url.searchParams.set(name, value);
      else url.search += `${url.search ? '&' : '?'}${encodeURIComponent(name)}=${encodeURIComponent(value)}`;
    }

    const payload = request.body === undefined ? undefined : writeBody(operation.requestBody, request.body);
    const givenHeaders = this.givenHeaders(operation, given);
    const headers = {
      Accept: operation.response && !operation.response.mediaType.includes('*') ? operation.response.mediaType : 'application/json',
      ...(payload?.contentType && { 'Content-Type': payload.contentType }),
      ...givenHeaders,
      ...attached.headers,
    };
    const isPersonal = [attached.headers, attached.query, givenHeaders].some((values) => Object.keys(values).length > 0) || attached.usesCookie;
    const response = await this.reach(url.href, {
      method: operation.method,
      headers,
      ...(payload && { body: payload.body }),
      credentials: attached.usesCookie ? 'include' : 'same-origin',
      redirect: isPersonal ? 'manual' : 'follow',
    });
    return this.readAnswer(response);
  }

  private requireParameters(operation: ApiOperation, values: Values, request: ApiRequest): void {
    const missing = requiredParametersOf(operation).filter(
      (parameter) => isMissing(values[parameter.name]) && !(parameter.in === 'query' && request.url),
    );
    if (missing.length > 0) throw new MissingParametersError(operation, missing);
  }

  private addressOf(operation: ApiOperation, { path = {}, query = {}, url }: ApiRequest, given: Values): URL {
    const base = this.connection.baseUrlOf(operation);
    const address = base + writePath(operation, path);
    if (url === undefined) {
      const names = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
      const givenQuery = Object.fromEntries(Object.entries(given).filter(([name]) => names.includes(name)));
      const search = writeQuery(operation, { ...givenQuery, ...query });
      return new URL(search ? `${address}${address.includes('?') ? '&' : '?'}${search}` : address);
    }
    const next = new URL(url, address);
    if (next.origin !== new URL(base).origin) {
      throw new ApiError(`The next page is at ${next.origin}, which is not the API's own address, so it was not opened.`);
    }
    return next;
  }

  private givenHeaders(operation: ApiOperation, given: Values): Record<string, string> {
    const headers = operation.parameters.filter((parameter) => parameter.in === 'header' && !isMissing(given[parameter.name]));
    return Object.fromEntries(headers.map(({ name }) => [name, writeHeader(given[name])]));
  }

  private async reach(url: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetch(url, init);
    } catch {
      throw new ApiError(`${new URL(url).origin} could not be reached. The network may be down, or the API may not allow requests from this page.`);
    }
  }

  private async readAnswer(response: Response): Promise<ApiAnswer> {
    const { status } = response;
    if (response.type === 'opaqueredirect' || (status >= 300 && status < 400)) {
      throw new ApiError('The API redirected the request. It was not followed, because it would carry your credentials along.', {
        ...(status > 0 && { status }),
      });
    }
    if (!response.ok) throw await readRefusal(response);
    const text = await response.text();
    const contentType = response.headers.get('content-type') ?? '';
    const answer = { status, link: response.headers.get('link') };
    if (text === '') return { ...answer, body: undefined };
    if (contentType && !JSON_TYPE.test(contentType)) return { ...answer, body: text };
    try {
      return { ...answer, body: JSON.parse(text) };
    } catch {
      throw new ApiError('The response could not be read as JSON.', { status });
    }
  }
}

export function requiredParametersOf(operation: ApiOperation): ApiParameter[] {
  return operation.parameters.filter(
    ({ name, in: place, required }) => required && (place === 'query' || (place === 'header' && !RESERVED_HEADERS.includes(name.toLowerCase()))),
  );
}
