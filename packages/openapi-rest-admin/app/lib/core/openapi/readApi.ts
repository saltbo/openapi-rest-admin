import type { SourceDocument } from './readDocument';
import type { SchemaReader } from './SchemaReader';
import type { ApiBody, ApiModel, ApiOperation, ApiParameter } from './types';

type Raw = Record<string, any>;

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query'];
const JSON_MEDIA_TYPE = /^(application\/json|[^/]+\/([^;]+\+)?json|\*\/\*|application\/\*)\s*(;|$)/i;
const FORM_MEDIA_TYPE = /^(application\/x-www-form-urlencoded|multipart\/form-data)/i;

export function readApi(document: SourceDocument, reader: SchemaReader, documentUrl: string | null): ApiModel {
  const { root, specVersion } = document;
  return {
    title: root.info.title,
    version: String(root.info.version),
    description: root.info.description,
    specVersion,
    servers: readServers(root, documentUrl),
    pathCount: Object.keys(root.paths).length,
    operations: Object.entries(root.paths)
      .filter(([path]) => path.startsWith('/'))
      .flatMap(([path, pathItem]) => readPath(path, reader.follow(pathItem) ?? {}, reader)),
  };
}

function readServers(root: Raw, documentUrl: string | null): string[] {
  const declared: Raw[] = root.servers ?? [];
  const urls = declared.map((server) =>
    String(server.url).replace(/\{([^}]+)\}/g, (template, name) => server.variables?.[name]?.default ?? template),
  );
  if (!documentUrl) return urls;
  return (urls.length > 0 ? urls : ['/']).map((url) => new URL(url, documentUrl).href.replace(/\/$/, ''));
}

function readPath(path: string, pathItem: Raw, reader: SchemaReader): ApiOperation[] {
  const declared = [
    ...METHODS.filter((method) => pathItem[method]).map((method) => [method, pathItem[method]] as const),
    ...Object.entries((pathItem.additionalOperations ?? {}) as Raw),
  ];
  return declared.map(([method, operation]) => ({
    method: method.toUpperCase(),
    path,
    operationId: operation.operationId,
    summary: operation.summary,
    description: operation.description,
    tags: operation.tags ?? [],
    parameters: readParameters([...(pathItem.parameters ?? []), ...(operation.parameters ?? [])], reader),
    requestBody: readRequestBody(operation.requestBody, reader),
    response: readResponse(operation.responses, reader),
  }));
}

function readParameters(sources: unknown[], reader: SchemaReader): ApiParameter[] {
  const parameters = new Map<string, ApiParameter>();
  for (const source of sources) {
    const parameter = reader.follow(source);
    if (!parameter) continue;
    const [content] = Object.values((parameter.content ?? {}) as Raw);
    parameters.set(`${parameter.in}:${parameter.name}`, {
      name: parameter.name,
      in: parameter.in,
      required: parameter.required ?? false,
      description: parameter.description,
      schema: reader.read(parameter.schema ?? content?.schema),
    });
  }
  return [...parameters.values()];
}

function readRequestBody(source: unknown, reader: SchemaReader): ApiOperation['requestBody'] {
  const requestBody = reader.follow(source);
  const body = requestBody && (pickBody(requestBody, JSON_MEDIA_TYPE, reader) ?? pickBody(requestBody, FORM_MEDIA_TYPE, reader));
  return body && { ...body, required: requestBody.required ?? false };
}

function readResponse(responses: Raw = {}, reader: SchemaReader): ApiOperation['response'] {
  const declared = Object.keys(responses).filter((status) => /^2/.test(status)).sort();
  const statuses = declared.length > 0 ? declared : ['default'];
  for (const status of statuses) {
    const body = pickBody(reader.follow(responses[status]) ?? {}, JSON_MEDIA_TYPE, reader);
    if (body) return { ...body, status };
  }
  return undefined;
}

function pickBody(described: Raw, accepted: RegExp, reader: SchemaReader): ApiBody | undefined {
  const mediaTypes = Object.keys(described.content ?? {}).filter((mediaType) => accepted.test(mediaType));
  const mediaType = mediaTypes.find((type) => type.startsWith('application/json')) ?? mediaTypes[0];
  const schema = mediaType && reader.follow(described.content[mediaType])?.schema;
  return schema ? { mediaType, schema } : undefined;
}
