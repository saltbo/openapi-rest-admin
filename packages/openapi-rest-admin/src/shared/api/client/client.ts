import mime from 'mime/lite';
import type { RequestHooks } from '../../../../adapter.d.ts';
import type { ApiOperation, ApiParameter, ListedResource, Resource, Schema } from '../openapi';
import { sendWithHooks } from '../requestHooks';
import { addressWithoutQuery, type ApiConnection } from './ApiConnection';
import { namesSecret } from '~/shared/lib/secrets';
import { ApiError, MissingParametersError, noAnswerFrom, readRefusal } from './ApiError';
import { readJson } from './exactJson';
import { isWithin } from './isWithin';
import { type PagePosition, pageSizeOf, readPage, type ResourcePage, valueAt, writePosition } from './paging';
import { isMissing, type Values, writeBody, writeHeader, writePath, writeQuery } from './serialize';

export type Fetch = (request: Request) => Promise<Response>;

export interface ApiRequest {
  path?: Values;
  preset?: Values;
  query?: Values;
  body?: unknown;
  url?: string;
}

export interface ApiAnswer {
  status: number;
  body: unknown;
  link: string | null;
  isUnreadable?: true;
}

const RESERVED_HEADERS = ['accept', 'content-type', 'authorization'];
const ACCEPTED = 202;
const WITHOUT_CONTENT = [204, 205];
const JSON_TYPE = /[/+]json\b/i;
const TEXT_TYPE = /^(text\/|application\/([^;]+\+)?(xml|yaml|x-yaml|sql|x-ndjson|jsonl|javascript|x-www-form-urlencoded))/i;

export class ApiClient {
  constructor(
    private readonly connection: ApiConnection,
    private readonly fetch: Fetch,
    private readonly hooks: RequestHooks = {},
  ) {}

  async list(
    resource: ListedResource,
    { path, preset, query, position = { page: 1 }, pageSize }: Omit<ApiRequest, 'body' | 'url'> & { position?: PagePosition; pageSize: number },
  ): Promise<ResourcePage> {
    const { list } = resource.operations;
    const size = pageSizeOf(resource, pageSize);
    const answer = await this.sendForRecords(list, {
      path,
      preset,
      query: { ...query, ...writePosition(resource, position, size) },
      ...('url' in position && { url: position.url }),
    });
    const found = WITHOUT_CONTENT.includes(answer.status) ? null : valueAt(answer.body, resource.listAt);
    const { valueField } = resource;
    const records = valueField !== undefined && Array.isArray(found) ? found.map((value) => ({ [valueField]: value })) : found;
    if (!Array.isArray(records) && answer.status === ACCEPTED) {
      throw new ApiError('The API has accepted the request and has no list yet.', { kind: 'still-preparing', status: ACCEPTED });
    }
    if (!Array.isArray(records) && records !== null) {
      const place = resource.listAt.join('.');
      throw new ApiError(`The document says that the response has a list${place && ` at "${place}"`}, and it has none.`, {
        kind: 'list-missing',
        about: place,
        status: answer.status,
      });
    }
    return readPage(resource, position, size, { ...answer, records: records ?? [] });
  }

  async read(resource: Resource, operation: ApiOperation, request: ApiRequest): Promise<any> {
    const { body } = await this.sendForRecords(operation, request);
    return valueAt(body, resource.recordAt ?? []);
  }

  private async sendForRecords(operation: ApiOperation, request: ApiRequest): Promise<ApiAnswer> {
    const answer = await this.send(operation, request);
    if (answer.isUnreadable) throw new ApiError('The response could not be read as JSON.', { kind: 'unreadable', status: answer.status });
    return answer;
  }

  async send(operation: ApiOperation, request: ApiRequest = {}): Promise<ApiAnswer> {
    const given = this.connection.parametersOf(operation);
    this.requireParameters(operation, { ...operation.headers, ...request.preset, ...given, ...request.query }, request);

    const url = this.targetOf(operation, request, given);
    const attached = this.connection.attachCredentials(operation, url.origin);
    for (const [name, value] of Object.entries(attached.query)) {
      if (url.searchParams.has(name)) url.searchParams.set(name, value);
      else url.search += `${url.search ? '&' : '?'}${encodeURIComponent(name)}=${encodeURIComponent(value)}`;
    }

    const payload = request.body === undefined ? undefined : writeBody(operation.requestBody, request.body);
    const givenHeaders = this.givenHeaders(operation, given);
    const headers = {
      Accept: acceptedBy(operation),
      ...(payload?.contentType && { 'Content-Type': payload.contentType }),
      ...operation.headers,
      ...givenHeaders,
      ...attached.headers,
    };
    const isPersonal = [attached.headers, attached.query, givenHeaders].some((values) => Object.keys(values).length > 0) || attached.usesCookie;
    const original = buildRequest(url, {
      method: operation.method,
      headers,
      ...(payload && { body: payload.body }),
      credentials: attached.usesCookie ? 'include' : 'same-origin',
      redirect: isPersonal ? 'manual' : 'follow',
    });
    const response = await sendWithHooks(
      (changed) => {
        this.connection.requireOwnAddress(changed.url);
        return this.reach(isPersonal ? confine(changed, url.origin) : changed);
      },
      original,
      operation,
      this.hooks,
    );
    return this.readAnswer(operation, response, url);
  }

  private requireParameters(operation: ApiOperation, values: Values, request: ApiRequest): void {
    const missing = requiredParametersOf(operation).filter(
      (parameter) => isMissing(values[parameter.name]) && !(parameter.in === 'query' && request.url),
    );
    if (missing.length > 0) throw new MissingParametersError(operation, missing, request.preset);
  }

  addressOf(operation: ApiOperation, { path = {}, preset = {}, query = {} }: ApiRequest = {}, secrets: 'masked' | 'absent' = 'masked'): string {
    const address = this.connection.shownBaseUrlOf(operation) + writePath(operation, path);
    const values = Object.entries(this.queryValues(operation, { preset, query }, this.connection.parametersOf(operation)));
    const shown = secrets === 'absent' ? values.filter(([name]) => !namesSecret(name)) : values.map(([name, value]) => [name, namesSecret(name) && !isMissing(value) ? '***' : value]);
    const written = withQuery(address, writeQuery(operation, Object.fromEntries(shown)));
    return (URL.canParse(written) ? new URL(written).href : written).replace(/%7B/gi, '{').replace(/%7D/gi, '}');
  }

  private queryValues(operation: ApiOperation, { preset, query }: ApiRequest, given: Values): Values {
    const names = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
    return { ...preset, ...Object.fromEntries(Object.entries(given).filter(([name]) => names.includes(name))), ...query };
  }

  private targetOf(operation: ApiOperation, { path = {}, preset = {}, query = {}, url }: ApiRequest, given: Values): URL {
    const base = this.connection.baseUrlOf(operation);
    const address = base + writePath(operation, path);
    if (url === undefined) {
      const target = new URL(withQuery(address, writeQuery(operation, this.queryValues(operation, { preset, query }, given))));
      if (!isWithin(target.href, base)) {
        const about = addressWithoutQuery(target.href);
        throw new ApiError(`${about} is not at ${base}, the address of the API, so nothing was sent.`, { kind: 'address-elsewhere', about });
      }
      return target;
    }
    const next = new URL(url, address);
    if (!isWithin(next.href, base)) {
      const about = addressWithoutQuery(next.href);
      throw new ApiError(`The next page is at ${about}, which is not the API's own address, so it was not opened.`, {
        kind: 'next-page-elsewhere',
        about,
      });
    }
    return next;
  }

  private givenHeaders(operation: ApiOperation, given: Values): Record<string, string> {
    const headers = operation.parameters.filter((parameter) => parameter.in === 'header' && !isMissing(given[parameter.name]));
    return Object.fromEntries(headers.map(({ name }) => [name, writeHeader(given[name])]));
  }

  private async reach(request: Request): Promise<Response> {
    let response: Response;
    try {
      response = await this.fetch(request);
    } catch (cause) {
      throw cause instanceof ApiError ? cause : noAnswerFrom(new URL(request.url).origin);
    }
    const { status } = response;
    if (response.type === 'opaqueredirect' || (status >= 300 && status < 400)) {
      throw new ApiError('The API redirected the request. It was not followed, because it would carry your credentials along.', {
        kind: 'redirected',
        ...(status > 0 && { status }),
      });
    }
    return response;
  }

  private async readAnswer(operation: ApiOperation, response: Response, url: URL): Promise<ApiAnswer> {
    const { status } = response;
    if (!response.ok) throw await readRefusal(response);
    const answer = { status, link: response.headers.get('link') };
    const contentType = response.headers.get('content-type') ?? '';
    const isAttached = /^\s*attachment/i.test(response.headers.get('content-disposition') ?? '');
    const isFile = givesFile(operation) || (contentType && !JSON_TYPE.test(contentType) && (isAttached || !TEXT_TYPE.test(contentType)));
    if (isFile) return { ...answer, body: await readFile(response, nameFromAddress(operation, url)) };
    const text = await response.text();
    if (text === '') return { ...answer, body: undefined };
    if (contentType && !JSON_TYPE.test(contentType)) return { ...answer, body: text };
    try {
      return { ...answer, body: readJson(text) };
    } catch {
      return { ...answer, body: text, isUnreadable: true };
    }
  }
}

const withQuery = (address: string, search: string) => (search ? `${address}${address.includes('?') ? '&' : '?'}${search}` : address);

function acceptedBy({ response }: ApiOperation): string {
  if (!response) return 'application/json, */*;q=0.5';
  if (response.mediaType.includes('*')) return JSON_TYPE.test(response.mediaType) || describesFields(response.content) ? 'application/json' : '*/*';
  return JSON_TYPE.test(response.mediaType) ? response.mediaType : `${response.mediaType}, */*;q=0.5`;
}

const describesFields = ({ type }: Schema) => type === 'object' || type === 'array';

const givesFile = ({ response, answersWith }: ApiOperation) => answersWith === 'redirect' || response?.content.format === 'binary';

async function readFile(response: Response, nameInAddress: string): Promise<File | undefined> {
  const content = await response.blob();
  if (content.size === 0) return undefined;
  const type = response.headers.get('content-type') ?? '';
  const name = nameGivenIn(response.headers.get('content-disposition') ?? '') ?? withExtension(nameInAddress, type);
  return new File([content], name.replace(/[\\/]/g, '_'), { type });
}

function nameGivenIn(disposition: string): string | undefined {
  const encoded = /filename\*\s*=\s*utf-8'[^']*'([^;]+)/i.exec(disposition)?.[1].trim();
  try {
    if (encoded) return decodeURIComponent(encoded);
  } catch {}
  return /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition)?.slice(1).find(Boolean)?.trim();
}

function nameFromAddress({ path }: ApiOperation, { pathname }: URL): string {
  const parts = path.split('/').slice(-2);
  const [before, last] = pathname.split('/').slice(-2).map(decodeURIComponent);
  return parts[1].includes('{') || !parts[0].includes('{') ? last : `${before}-${last}`;
}

function withExtension(name: string, type: string): string {
  const extension = mime.getExtension(type);
  return !extension || extension === 'bin' || /\.\w{1,5}$/.test(name) ? name : `${name}.${extension}`;
}

function buildRequest(url: URL, init: RequestInit): Request {
  try {
    return new Request(url, init);
  } catch {
    throw new ApiError('The request could not be built. A header value or a credential has characters that a request cannot carry.', {
      kind: 'unsendable',
    });
  }
}

function confine(request: Request, origin: string): Request {
  const target = new URL(request.url).origin;
  if (target !== origin) {
    throw new ApiError(`hooks.beforeRequest returned a request to ${target}. It was not sent, because it was made with credentials for ${origin}.`);
  }
  return request.redirect === 'manual' ? request : new Request(request, { redirect: 'manual' });
}

export function requiredParametersOf(operation: ApiOperation): ApiParameter[] {
  return operation.parameters.filter(
    ({ name, in: place, required }) => required && (place === 'query' || (place === 'header' && !RESERVED_HEADERS.includes(name.toLowerCase()))),
  );
}
