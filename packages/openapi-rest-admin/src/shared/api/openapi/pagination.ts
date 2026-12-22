import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, Pagination, SchemaSource } from './types';

const BACK = ['before', 'endingbefore', 'pagebefore', 'prevcursor', 'previouscursor'];
const PAGE = ['page', 'pagenumber', 'pageno', 'pagenum', 'pageindex', 'currentpage'];
const OFFSET = ['offset', 'skip', 'pageoffset'];
const CURSOR = ['cursor', 'pagecursor', 'pagetoken', 'nexttoken', 'continuationtoken', 'continue', 'after', 'pageafter', 'startingafter'];
const SIZE = ['pagesize', 'perpage', 'limit', 'pagelimit', 'size', 'maxresults', 'maxitems'];
const TOTAL = ['total', 'totalcount', 'totalitems', 'totalelements', 'totalresults'];
const NEXT = ['nextcursor', 'nextpagetoken', 'nexttoken', 'continuationtoken', 'continue', 'endcursor', 'next', 'nexturl', 'nexturi', 'nextlink', 'nextpageurl', 'nextpageuri', 'nextpagelink'];
const MORE = ['hasmore', 'hasnext', 'hasnextpage'];

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function readPagination(reader: SchemaReader, operation: ApiOperation): Pagination {
  const queries = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
  const pick = (names: string[]) => queries.find((query) => names.includes(plain(query)));
  const response = operation.response!.schema;
  const sizeParameter = pick(SIZE);
  const totalAt = findField(reader, response, TOTAL);
  const nextAt = findField(reader, response, NEXT);
  const moreAt = findMore(reader, operation);
  const shared = { ...(sizeParameter && { sizeParameter }), ...(totalAt && { totalAt }), ...(nextAt && { nextAt }), ...(moreAt && { moreAt }) };

  const page = pick(PAGE);
  if (page) return { style: 'page', parameter: page, ...shared, ...(countsFromZero(operation, page) && { startsAtZero: true as const }) };
  const offset = pick(OFFSET);
  if (offset) return { style: 'offset', parameter: offset, ...shared };
  const cursor = pick(CURSOR);
  if (cursor) {
    const next = nextAt ?? findField(reader, response, [plain(cursor)]);
    return { style: 'cursor', parameter: cursor, ...shared, ...(next && { nextAt: next }) };
  }
  return { style: 'none', ...shared };
}

export function isPagingParameter(name: string): boolean {
  return [PAGE, OFFSET, CURSOR, SIZE, BACK].some((names) => names.includes(plain(name)));
}

export const isPagingField = (name: string): boolean => [PAGE, OFFSET, CURSOR, SIZE, BACK, TOTAL, NEXT, MORE].some((names) => names.includes(plain(name)));

export function findMore(reader: SchemaReader, operation: ApiOperation): string[] | undefined {
  return findField(reader, operation.response!.schema, MORE);
}

export function countsFromZero(operation: ApiOperation, page: string): boolean {
  const { schema } = operation.parameters.find((parameter) => parameter.in === 'query' && parameter.name === page)!;
  return (schema.default ?? schema.minimum) === 0;
}

function findField(reader: SchemaReader, source: SchemaSource, names: string[]): string[] | undefined {
  const properties = Object.entries(reader.readRecord(source).properties ?? {});
  const direct = properties.find(([name]) => names.includes(plain(name)));
  if (direct) return [direct[0]];
  for (const [name, property] of properties) {
    const inner = Object.keys(reader.readRecord(property).properties ?? {}).find((field) => names.includes(plain(field)));
    if (inner) return [name, inner];
  }
  return undefined;
}
