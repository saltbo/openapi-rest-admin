import type { SourceDocument } from './readDocument';
import type { SchemaReader } from './SchemaReader';
import { fillServer, readServers } from './servers';
import type { ApiBody, ApiModel, ApiOperation, ApiParameter, Schema, SecurityScheme } from './types';

type Raw = Record<string, any>;

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace', 'query'];
const PLAIN_JSON = /^application\/json\s*(;|$)/i;
const LIST_OF_CHANGES = /^application\/json-patch\+json/i;
const MAP_FEATURES = /^application\/(vnd\.)?geo\+json/i;
export const JSON_MEDIA_TYPE = /^(application\/json|[^/]+\/([^;]+\+)?json|\*\/\*|application\/\*)\s*(;|$)/i;
const FORM_LEVELS = 4;
const RESPONSE_LEVELS = 3;
const TEXT_MEDIA_TYPE = /^(text\/|application\/([^;]+\+)?(xml|yaml|x-yaml|sql|x-ndjson|jsonl|javascript))/i;
const NO_CONTENT = ['204', '205'];
export const RAW_MEDIA_TYPE = /^(text\/(?!event-stream)|application\/(octet-stream|(x-)?yaml|sql))/i;
const FORM_MEDIA_TYPE = /^(application\/x-www-form-urlencoded|multipart\/form-data)/i;

export function readApi(document: SourceDocument, reader: SchemaReader, documentUrl: string | null, adapted: Raw = {}): ApiModel {
  const { root, specVersion } = document;
  const declared = readServers(root.servers, documentUrl);
  const serverChoices = declared.length > 0 || !documentUrl ? declared : readServers([{ url: '/' }], documentUrl);
  return {
    title: root.info.title,
    version: String(root.info.version),
    description: root.info.description,
    specVersion,
    servers: serverChoices.map((server) => fillServer(server)),
    serverChoices,
    securitySchemes: readSecuritySchemes({ ...root.components?.securitySchemes, ...adapted }, reader),
    pathCount: Object.keys(root.paths).length,
    operations: Object.entries(root.paths)
      .filter(([path]) => path.startsWith('/'))
      .flatMap(([path, pathItem]) => readPath(path, reader.follow(pathItem) ?? {}, root.security, documentUrl, reader)),
  };
}

function readSecuritySchemes(declared: Raw, reader: SchemaReader): Record<string, SecurityScheme> {
  return Object.fromEntries(
    Object.entries(declared).flatMap(([name, source]) => {
      const scheme = reader.follow(source);
      return scheme ? [[name, readSecurityScheme(scheme)]] : [];
    }),
  );
}

function readSecurityScheme(scheme: Raw): SecurityScheme {
  const { description } = scheme;
  const http = scheme.type === 'http' ? String(scheme.scheme).toLowerCase() : undefined;
  if (scheme.type === 'apiKey') return { type: 'apiKey', in: scheme.in, parameter: scheme.name, description };
  if (http === 'basic' || http === 'bearer') return { type: http, description };
  if (scheme.type === 'oauth2' || scheme.type === 'openIdConnect') return { type: 'oauth', description };
  return { type: 'unsupported', declared: http ?? String(scheme.type), description };
}

function readPath(path: string, pathItem: Raw, security: Raw[] | undefined, documentUrl: string | null, reader: SchemaReader): ApiOperation[] {
  const declared = [
    ...METHODS.filter((method) => pathItem[method]).map((method) => [method, pathItem[method]] as const),
    ...Object.entries((pathItem.additionalOperations ?? {}) as Raw),
  ];
  return declared.map(([method, operation]) => {
    const servers = readServers(operation.servers ?? pathItem.servers, documentUrl);
    const requirements: Raw[] | undefined = operation.security ?? security;
    return {
      method: method.toUpperCase(),
      path,
      operationId: operation.operationId,
      summary: operation.summary,
      description: operation.description,
      tags: operation.tags ?? [],
      parameters: readParameters([...(pathItem.parameters ?? []), ...(operation.parameters ?? [])], reader),
      requestBody: readRequestBody(operation.requestBody, reader),
      response: readResponse(operation.responses, reader),
      ...answerWithoutContent(operation.responses),
      ...(servers.length > 0 && { servers }),
      ...(requirements && { security: requirements.map((requirement) => Object.keys(requirement)) }),
    };
  });
}

function readParameters(sources: unknown[], reader: SchemaReader): ApiParameter[] {
  const parameters = new Map<string, ApiParameter>();
  for (const source of sources) {
    const parameter = reader.follow(source);
    if (!parameter) continue;
    const [mediaType, content] = Object.entries((parameter.content ?? {}) as Raw)[0] ?? [];
    parameters.set(`${parameter.in}:${parameter.name}`, {
      name: parameter.name,
      in: parameter.in,
      required: parameter.required ?? false,
      description: parameter.description,
      schema: reader.read(parameter.schema ?? content?.schema),
      style: parameter.style,
      explode: parameter.explode,
      allowReserved: parameter.allowReserved,
      mediaType,
    });
  }
  return [...parameters.values()];
}

function readRequestBody(source: unknown, reader: SchemaReader): ApiOperation['requestBody'] {
  const requestBody = reader.follow(source);
  const body = requestBody && (pickBody(requestBody, JSON_MEDIA_TYPE, reader) ?? pickBody(requestBody, FORM_MEDIA_TYPE, reader) ?? pickBody(requestBody, RAW_MEDIA_TYPE, reader));
  if (!body) return undefined;
  let form: Schema | undefined;
  return {
    ...body,
    required: requestBody.required ?? false,
    encoding: reader.follow(requestBody.content[body.mediaType])?.encoding ?? {},
    get form() {
      return (form ??= RAW_MEDIA_TYPE.test(body.mediaType) ? textOrFile(body.mediaType) : reader.expandRecord(body.schema, FORM_LEVELS));
    },
  };
}

const textOrFile = (mediaType: string): Schema => ({ type: 'string', ...(/octet-stream/i.test(mediaType) && { format: 'binary' }) });

function readResponse(responses: Raw = {}, reader: SchemaReader): ApiOperation['response'] {
  const declared = Object.keys(responses).filter((status) => /^2/.test(status)).sort();
  const statuses = declared.length > 0 ? declared : ['default'];
  for (const pick of [pickJson, pickContent]) {
    for (const status of statuses) {
      const body = pick(reader.follow(responses[status]) ?? {}, reader);
      if (!body) continue;
      let content: Schema | undefined;
      return {
        ...body,
        status,
        get content() {
          return (content ??= reader.expandRecord(body.schema, RESPONSE_LEVELS));
        },
      };
    }
  }
  return undefined;
}

function answerWithoutContent(responses: Raw = {}): Pick<ApiOperation, 'answersWith'> {
  const declared = Object.keys(responses).filter((status) => /^2|^30[12378]$/.test(status));
  if (declared.length === 0) return {};
  if (declared.every((status) => NO_CONTENT.includes(status))) return { answersWith: 'nothing' };
  return declared.every((status) => status.startsWith('3')) ? { answersWith: 'redirect' } : {};
}

function pickJson(described: Raw, reader: SchemaReader): ApiBody | undefined {
  const body = pickBody(described, JSON_MEDIA_TYPE, reader);
  const isOnlyText = body !== undefined && reader.read(body.schema).type === 'string';
  const givesFile = Object.keys(described.content ?? {}).some((type) => !JSON_MEDIA_TYPE.test(type) && !TEXT_MEDIA_TYPE.test(type));
  return isOnlyText && givesFile ? undefined : body;
}

function pickContent({ content = {} }: Raw, reader: SchemaReader): ApiBody | undefined {
  const mediaTypes = Object.keys(content);
  const mediaType = mediaTypes.find((type) => TEXT_MEDIA_TYPE.test(type)) ?? mediaTypes[0];
  if (mediaType === undefined) return undefined;
  const described = reader.follow(content[mediaType]) ?? {};
  const schema = reader.read(described.schema);
  const isText = schema.format !== 'binary' && (TEXT_MEDIA_TYPE.test(mediaType) || (/^application\//i.test(mediaType) && schema.type === 'string' && !schema.format));
  const example = exampleOf(described, reader) ?? schema.example;
  return { mediaType, schema: { type: 'string', ...(!isText && { format: 'binary' }) }, ...(typeof example === 'string' && { example }) };
}

function pickBody(described: Raw, accepted: RegExp, reader: SchemaReader): ApiBody | undefined {
  const mediaTypes = Object.keys(described.content ?? {}).filter((mediaType) => accepted.test(mediaType) && !LIST_OF_CHANGES.test(mediaType));
  const mediaType = mediaTypes.find((type) => PLAIN_JSON.test(type)) ?? mediaTypes.find((type) => !MAP_FEATURES.test(type)) ?? mediaTypes[0];
  const content = mediaType && reader.follow(described.content[mediaType]);
  if (!content || !content.schema) return undefined;
  const example = exampleOf(content, reader);
  return { mediaType, schema: content.schema, ...(example !== undefined && { example }) };
}

const exampleOf = (content: Raw, reader: SchemaReader): unknown => content.example ?? reader.follow(Object.values(content.examples ?? {})[0])?.value;
