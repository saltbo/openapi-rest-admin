import LinkHeader from 'http-link-header';
import type { ApiParameter, Resource } from '../../openapi';
import type { Values } from './serialize';

export type PagePosition = { page: number } | { at: string | number } | { url: string };

export interface ResourcePage<T = any> {
  records: T[];
  total?: number;
  pageSize: number;
  isNumbered: boolean;
  next?: PagePosition;
}

export interface PageAnswer {
  body: unknown;
  link: string | null;
  records: unknown[];
}

const CURSOR_FIELD = /cursor|token|continu/i;

export const valueAt = (body: unknown, at: string[]): unknown => at.reduce<any>((node, field) => node?.[field], body);

export function pageSizeOf(resource: Resource, wanted: number): number {
  const parameter = sizeParameterOf(resource);
  return Math.min(wanted, parameter?.schema.maximum ?? wanted);
}

export function writePosition(resource: Resource, position: PagePosition, pageSize: number): Values {
  const { pagination } = resource;
  if (pagination.style === 'none') return {};
  const size = pagination.sizeParameter ? { [pagination.sizeParameter]: pageSize } : {};
  if ('at' in position) return { [pagination.parameter]: position.at, ...size };
  if (!('page' in position)) return {};
  if (pagination.style === 'page') return { [pagination.parameter]: pagination.startsAtZero ? position.page - 1 : position.page, ...size };
  if (pagination.style === 'offset') return { [pagination.parameter]: (position.page - 1) * pageSize, ...size };
  return size;
}

export function readPage(resource: Resource, position: PagePosition, pageSize: number, answer: PageAnswer): ResourcePage {
  const { pagination } = resource;
  const total = pagination.totalAt && Number(valueAt(answer.body, pagination.totalAt) ?? Number.NaN);
  const hasTotal = total !== undefined && Number.isFinite(total);
  const isNumbered = hasTotal && 'page' in position && pagination.sizeParameter !== undefined && ['page', 'offset'].includes(pagination.style);
  const next = findNext(resource, position, pageSize, answer, hasTotal ? total : undefined);
  return { records: answer.records, pageSize, isNumbered, ...(hasTotal && { total }), ...(next && { next }) };
}

function findNext(resource: Resource, position: PagePosition, pageSize: number, answer: PageAnswer, total?: number): PagePosition | undefined {
  const { pagination } = resource;
  const saysWhere = pagination.isDeclared && (pagination.style === 'none' || pagination.totalAt || pagination.nextAt);
  if (answer.link && !saysWhere) {
    const [next] = LinkHeader.parse(answer.link).rel('next');
    return next && { url: next.uri };
  }
  if (total !== undefined && 'page' in position && pagination.sizeParameter && ['page', 'offset'].includes(pagination.style)) {
    return position.page * pageSize < total ? { page: position.page + 1 } : undefined;
  }
  const hasMore = pagination.moreAt ? valueAt(answer.body, pagination.moreAt) : undefined;
  if (hasMore === false) return undefined;
  if (pagination.nextAt) return readNext(valueAt(answer.body, pagination.nextAt), pagination.nextAt.at(-1)!, pagination.style);
  if (pagination.style === 'cursor') return hasMore ? followRecord(resource, answer.records) : undefined;
  if (pagination.style === 'offset' && !pagination.sizeParameter) {
    const end = ('at' in position ? Number(position.at) : 0) + answer.records.length;
    return answer.records.length > 0 && !(total !== undefined && end >= total) ? { at: end } : undefined;
  }
  if (pagination.style === 'none' || !('page' in position)) return undefined;
  if (total !== undefined && position.page * answer.records.length >= total) return undefined;
  const isFull = answer.records.length > 0 && (!pagination.sizeParameter || answer.records.length >= pageSize);
  return hasMore || isFull ? { page: position.page + 1 } : undefined;
}

function readNext(value: any, field: string, style: string): PagePosition | undefined {
  const next = value?.href ?? value;
  if (next === undefined || next === null || next === '' || typeof next === 'boolean') return undefined;
  const isAddress = typeof next === 'string' && (/^https?:\/\//i.test(next) || (/^[/?]/.test(next) && !CURSOR_FIELD.test(field)));
  if (isAddress) return { url: next };
  return style === 'none' ? undefined : { at: next };
}

function followRecord(resource: Resource, records: unknown[]): PagePosition | undefined {
  const id = resource.identifier.recognized ? valueAt(records.at(-1), resource.identifier.at) : undefined;
  return typeof id === 'string' || typeof id === 'number' ? { at: id } : undefined;
}

function sizeParameterOf({ pagination, operations }: Resource): ApiParameter | undefined {
  return operations.list.parameters.find((parameter) => parameter.in === 'query' && parameter.name === pagination.sizeParameter);
}
