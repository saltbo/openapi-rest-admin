import {
  type ActionGroup,
  AdapterError,
  type ApiDescription,
  type DocumentProblem,
  describeApi,
  matchPath,
  parseText,
  type Resource,
  readDocumentObject,
  readDocumentText,
  type UnassignedOperation,
} from './openapi';
import { ApiError, addressWithoutQuery, readRefusal } from './client';

export interface ResourceStatistics {
  totalResources: number;
  totalPaths: number;
  totalOperations: number;
  unassignedOperations: number;
  methodCounts: Record<string, number>;
  tagCounts: Record<string, number>;
}

export interface ResourceDataItem {
  [key: string]: any;
}

export interface ResourceLocation {
  resource: Resource;
  showsRecord: boolean;
}

type FetchDocument = (url: string) => Promise<Response>;

export class OpenAPIDocumentParser {
  private described: ApiDescription | null = null;

  async parseDocument(source: string | object, adapter?: string | object, load: FetchDocument = (url) => fetch(url)): Promise<void> {
    const rules = typeof adapter === 'string' ? await fetchAdapter(adapter, load) : adapter;
    try {
      this.described =
        typeof source === 'string' ? await fetchApi(source, load, rules) : describeApi(readDocumentObject(structuredClone(source)), null, rules);
    } catch (error) {
      if (error instanceof AdapterError) throw error;
      throw new Error(`Failed to parse OpenAPI document: ${(error as Error).message}`, { cause: error });
    }
  }

  getApi(): ApiDescription {
    return this.api;
  }

  getDocumentInfo() {
    const { title, version, description, specVersion, servers } = this.api;
    return { title, version, description, openApiVersion: specVersion, servers };
  }

  getServers(): string[] {
    return this.api.servers;
  }

  getResources(): Resource[] {
    return this.api.resources;
  }

  getTopLevelResources(): Resource[] {
    return this.api.resources.filter((resource) => !resource.parent && resource.missingParameters.length === 0);
  }

  getResource(id: string): Resource | null {
    return this.api.resources.find((resource) => resource.id === id) ?? null;
  }

  getActionGroups(): ActionGroup[] {
    return this.api.groups;
  }

  getUnassignedOperations(): UnassignedOperation[] {
    return this.api.unassigned;
  }

  getProblems(): DocumentProblem[] {
    return this.api.problems;
  }

  locate(path: string): ResourceLocation | null {
    const [closest] = this.api.resources
      .flatMap((resource) => [
        { resource, showsRecord: false, template: resource.id },
        ...(resource.recordAddress ? [{ resource, showsRecord: true, template: resource.recordAddress }] : []),
      ])
      .filter(({ template }) => matchPath(template, path))
      .sort((a, b) => a.template.split('{').length - b.template.split('{').length);
    return closest ? { resource: closest.resource, showsRecord: closest.showsRecord } : null;
  }

  getResourceStatistics(): ResourceStatistics {
    const { resources, groups, unassigned, pathCount } = this.api;
    const operations = [
      ...new Set([
        ...resources.flatMap((resource) => Object.values(resource.operations)),
        ...[...resources, ...groups].flatMap(({ actions }) => actions.map((action) => action.operation)),
      ]),
    ];
    return {
      totalResources: resources.length,
      totalPaths: pathCount,
      totalOperations: operations.length,
      unassignedOperations: unassigned.length,
      methodCounts: countBy(operations.map((operation) => operation.method)),
      tagCounts: countBy(operations.flatMap((operation) => operation.tags)),
    };
  }

  private get api(): ApiDescription {
    if (!this.described) throw new Error('Document not parsed. Call parseDocument() first.');
    return this.described;
  }
}

async function fetchAdapter(source: string, load: FetchDocument): Promise<unknown> {
  const response = await loadFile(new URL(source, globalThis.document?.baseURI).href, load);
  if (!response.ok) throw await refusedFile(response, `Failed to fetch the adapter ${source}: ${response.status} ${response.statusText}`);
  try {
    return parseText(await response.text());
  } catch (error) {
    throw new Error(`Failed to read the adapter ${source}: ${(error as Error).message}`, { cause: error });
  }
}

async function fetchApi(source: string, load: FetchDocument, adapter: unknown): Promise<ApiDescription> {
  const url = new URL(source, globalThis.document?.baseURI).href;
  const response = await loadFile(url, load);
  if (!response.ok) throw await refusedFile(response, `Failed to fetch OpenAPI document: ${response.statusText || response.status}`);
  return describeApi(readDocumentText(await response.text()), url, adapter);
}

async function loadFile(url: string, load: FetchDocument): Promise<Response> {
  try {
    return await load(url);
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    const about = addressWithoutQuery(url);
    throw new ApiError(`${about} could not be reached. The network may be down, or the API may not allow requests from this page.`, { kind: 'unreachable', about });
  }
}

async function refusedFile(response: Response, message: string): Promise<ApiError> {
  const { status, statusText, message: reason } = await readRefusal(response);
  const about = [`${status} ${statusText}`.trim(), ...(reason !== statusText && !reason.startsWith('HTTP ') ? [reason] : [])].join('. ');
  return new ApiError(message, { kind: 'file-refused', about, status, statusText });
}

function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}
