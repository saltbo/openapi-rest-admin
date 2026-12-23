import type { ApiOperation, ApiParameter } from '../openapi';

type Raw = Record<string, any>;

const LONGEST_MESSAGE = 500;

export interface ErrorDetail {
  at?: string;
  message: string;
}

export type ApiErrorKind =
  | 'address-elsewhere'
  | 'address-incomplete'
  | 'file-refused'
  | 'list-missing'
  | 'next-page-elsewhere'
  | 'not-allowed-here'
  | 'redirected'
  | 'still-preparing'
  | 'unreachable'
  | 'unreadable'
  | 'unsendable'
  | 'values-missing';

interface Answer {
  kind?: ApiErrorKind;
  about?: string;
  status?: number;
  statusText?: string;
  details?: ErrorDetail[];
}

export class ApiError extends Error {
  readonly kind?: ApiErrorKind;
  readonly about: string;
  readonly status?: number;
  readonly statusText: string;
  readonly details: ErrorDetail[];

  constructor(message: string, answer: Answer = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = answer.kind;
    this.about = answer.about ?? '';
    this.status = answer.status;
    this.statusText = answer.statusText ?? '';
    this.details = answer.details ?? [];
  }
}

export function noAnswerFrom(about: string): ApiError {
  const isElsewhere = globalThis.location !== undefined && new URL(about).origin !== location.origin && navigator.onLine;
  if (!isElsewhere) return new ApiError(`${about} could not be reached. The network or the server may be down.`, { kind: 'unreachable', about });
  return new ApiError(
    `This page got no answer from ${about}. Most likely the API does not let a browser send this request from another site. A console can forward it through its own server. The network or the API may also be down.`,
    { kind: 'not-allowed-here', about },
  );
}

export class MissingParametersError extends ApiError {
  constructor(
    readonly operation: ApiOperation,
    readonly parameters: ApiParameter[],
    readonly preset: Record<string, unknown> = {},
  ) {
    const about = parameters.map((parameter) => parameter.name).join(', ');
    super(`The API needs a value for ${about}.`, { kind: 'values-missing', about });
    this.name = 'MissingParametersError';
  }
}

export async function readRefusal(response: Response): Promise<ApiError> {
  const { status, statusText } = response;
  const body = parse(await response.text(), response.headers.get('content-type') ?? '');
  const details = detailsOf(body);
  const message = messageOf(body) ?? details[0]?.message ?? (statusText || `HTTP ${status}`);
  return new ApiError(message, { status, statusText, details });
}

function parse(text: string, contentType: string): unknown {
  if (/html/i.test(contentType)) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text.trim() || undefined;
  }
}

function messageOf(body: unknown): string | undefined {
  if (typeof body === 'string') return body.slice(0, LONGEST_MESSAGE);
  if (!isObject(body)) return undefined;
  const texts = [body.detail, body.message, body.error_description, body.error?.message, body.error, body.msg, body.title];
  const text = texts.find((candidate) => typeof candidate === 'string' && candidate !== '');
  if (text) return text;
  return detailsOf(body).length > 0 ? undefined : JSON.stringify(body).slice(0, LONGEST_MESSAGE);
}

function detailsOf(body: unknown): ErrorDetail[] {
  if (!isObject(body)) return [];
  const listed = [body.errors, body.detail, body.details, body.error?.details].find((candidate) => typeof candidate === 'object' && candidate !== null);
  if (Array.isArray(listed)) return listed.map(readDetail).filter((detail) => detail !== undefined);
  return Object.entries((listed ?? {}) as Raw).flatMap(([at, messages]) =>
    [messages].flat().flatMap((message) => (typeof message === 'string' ? [{ at, message }] : [])),
  );
}

function readDetail(detail: unknown): ErrorDetail | undefined {
  if (typeof detail === 'string') return { message: detail };
  if (!isObject(detail)) return undefined;
  const message = [detail.detail, detail.message, detail.msg, detail.code].find((candidate) => typeof candidate === 'string');
  const at = Array.isArray(detail.loc) ? detail.loc.join('.') : (detail.pointer ?? detail.field ?? detail.path ?? detail.param);
  return message ? { ...(at !== undefined && { at: String(at) }), message } : undefined;
}

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
