import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, Pagination, SchemaSource } from './types';

const PAGE = ['page', 'pagenumber', 'pageno', 'pagenum', 'pageindex', 'currentpage'];
const OFFSET = ['offset', 'skip', 'pageoffset'];
const CURSOR = ['cursor', 'pagecursor', 'pagetoken', 'nexttoken', 'continuationtoken', 'continue', 'after', 'pageafter', 'startingafter'];
const SIZE = ['pagesize', 'perpage', 'limit', 'pagelimit', 'size', 'maxresults', 'maxitems'];
const TOTAL = ['total', 'totalcount', 'totalitems', 'totalelements', 'totalresults'];
const NEXT = ['nextcursor', 'nextpagetoken', 'nexttoken', 'continuationtoken', 'continue', 'endcursor'];

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function readPagination(reader: SchemaReader, operation: ApiOperation): Pagination {
  const queries = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
  const pick = (names: string[]) => queries.find((query) => names.includes(plain(query)));
  const response = operation.response!.schema;
  const sizeParameter = pick(SIZE);
  const totalAt = findField(reader, response, TOTAL);
  const shared = { ...(sizeParameter && { sizeParameter }), ...(totalAt && { totalAt }) };

  const page = pick(PAGE);
  if (page) return { style: 'page', parameter: page, ...shared };
  const offset = pick(OFFSET);
  if (offset) return { style: 'offset', parameter: offset, ...shared };
  const cursor = pick(CURSOR);
  if (cursor) {
    const nextAt = findField(reader, response, NEXT);
    return { style: 'cursor', parameter: cursor, ...shared, ...(nextAt && { nextAt }) };
  }
  return { style: 'none', ...shared };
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
