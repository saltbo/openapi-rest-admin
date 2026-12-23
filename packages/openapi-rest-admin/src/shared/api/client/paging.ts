import LinkHeader from 'http-link-header';
import type { ApiParameter, Resource } from '../openapi';
import type { Values } from './serialize';

export type PagePosition = { page: number } | { at: string | number } | { url: string };

export type DeadEnd = 'record-not-identified' | 'next-not-given';

export interface ResourcePage<T = any> {
  records: T[];
  total?: number;
  pageSize: number;
  isNumbered: boolean;
  next?: PagePosition;
  deadEnd?: DeadEnd;
}

export interface PageAnswer {
  body: unknown;
  link: string | null;
  records: unknown[];
}

const CURSOR_FIELD = /cursor|token|continu/i;

export const valueAt = (body: unknown, at: string[]): unknown => at.reduce<any>((node, field) => node?.[field], body);

export function pageSizeOf(resource: Resource, wanted: number): number {
  const { minimum = 1, maximum = wanted } = sizeParameterOf(resource)?.schema ?? {};
  return Math.max(minimum, Math.min(wanted, maximum));
}

export function pageSizesOf(resource: Resource, usual: number[]): number[] {
  const parameter = sizeParameterOf(resource);
  if (!parameter || resource.pagination.style === 'none') return [];
  const { maximum = Number.POSITIVE_INFINITY } = parameter.schema;
  return [...new Set(usual.filter((size) => size <= maximum).map((size) => pageSizeOf(resource, size)))];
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
  return { records: answer.records, pageSize, isNumbered, ...(hasTotal && { total }), ...(typeof next === 'string' ? { deadEnd: next } : next && { next }) };
}

export function pageOfWhole<T>(answer: ResourcePage<T>, position: PagePosition, pageSize: number): ResourcePage<T> | undefined {
  const total = answer.records.length;
  const isPart = answer.next || answer.deadEnd || (answer.total ?? total) > total;
  if (isPart || !('page' in position)) return undefined;
  if (total <= pageSize && position.page === 1) return answer;
  const end = position.page * pageSize;
  return {
    records: answer.records.slice(end - pageSize, end),
    total,
    pageSize,
    isNumbered: true,
    ...(end < total && { next: { page: position.page + 1 } }),
  };
}

function findNext(resource: Resource, position: PagePosition, pageSize: number, answer: PageAnswer, total?: number): PagePosition | DeadEnd | undefined {
  const { pagination } = resource;
  const saysWhere = pagination.isDeclared && (pagination.style === 'none' || pagination.nextAt || (pagination.totalAt && pagination.style !== 'cursor'));
  if (answer.link && !saysWhere) {
    const [next] = LinkHeader.parse(answer.link).rel('next');
    return next && { url: next.uri };
  }
  if (total !== undefined && 'page' in position && pagination.sizeParameter && ['page', 'offset'].includes(pagination.style)) {
    return position.page * pageSize < total ? { page: position.page + 1 } : undefined;
  }
  const hasMore = pagination.moreAt ? valueAt(answer.body, pagination.moreAt) : undefined;
  if (hasMore === false) return undefined;
  if (pagination.nextAt) {
    const next = readNext(valueAt(answer.body, pagination.nextAt), pagination.nextAt.at(-1)!, pagination.style);
    return next ?? (hasMore ? 'next-not-given' : undefined);
  }
  const isFull = answer.records.length > 0 && (!pagination.sizeParameter || answer.records.length >= pageSize);
  const isCutShort = total !== undefined && 'page' in position && answer.records.length < total;
  if (pagination.style === 'cursor') {
    if (hasMore || isCutShort || (total !== undefined && !('page' in position) && isFull)) return followRecord(resource, answer.records);
    return hasMore === undefined && total === undefined && isFull ? 'next-not-given' : undefined;
  }
  if (pagination.style === 'offset' && !pagination.sizeParameter) {
    const end = ('at' in position ? Number(position.at) : 0) + answer.records.length;
    return answer.records.length > 0 && !(total !== undefined && end >= total) ? { at: end } : undefined;
  }
  if (pagination.style === 'none') return (hasMore || isCutShort) && !pagination.isDeclared ? 'next-not-given' : undefined;
  if (!('page' in position)) return undefined;
  if (total !== undefined && position.page * answer.records.length >= total) return undefined;
  return hasMore || isFull ? { page: position.page + 1 } : undefined;
}

function readNext(value: any, field: string, style: string): PagePosition | undefined {
  const next = value?.href ?? value;
  if (next === undefined || next === null || next === '' || typeof next === 'boolean') return undefined;
  const isAddress = typeof next === 'string' && (/^https?:\/\//i.test(next) || (/^[/?]/.test(next) && !CURSOR_FIELD.test(field)));
  if (isAddress) return { url: next };
  return style === 'none' ? undefined : { at: next };
}

function followRecord(resource: Resource, records: unknown[]): PagePosition | DeadEnd {
  const id = valueAt(records.at(-1), resource.identifier.recognized ? resource.identifier.at : ['id']);
  return typeof id === 'string' || typeof id === 'number' ? { at: id } : 'record-not-identified';
}

function sizeParameterOf({ pagination, operations }: Resource): ApiParameter | undefined {
  return operations.list?.parameters.find((parameter) => parameter.in === 'query' && parameter.name === pagination.sizeParameter);
}
