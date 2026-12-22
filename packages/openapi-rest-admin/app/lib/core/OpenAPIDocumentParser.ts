import {
  type ApiDescription,
  type DocumentProblem,
  describeApi,
  matchPath,
  type Resource,
  readDocumentObject,
  readDocumentText,
  type UnassignedOperation,
} from './openapi';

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

export class OpenAPIDocumentParser {
  private described: ApiDescription | null = null;

  async parseDocument(source: string | object, fetchDocument: (url: string) => Promise<Response> = (url) => fetch(url)): Promise<void> {
    try {
      this.described = typeof source === 'string' ? await fetchApi(source, fetchDocument) : describeApi(readDocumentObject(structuredClone(source)), null);
    } catch (error) {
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
        ...(resource.operations.read ? [{ resource, showsRecord: true, template: resource.operations.read.path }] : []),
      ])
      .filter(({ template }) => matchPath(template, path))
      .sort((a, b) => a.template.split('{').length - b.template.split('{').length);
    return closest ? { resource: closest.resource, showsRecord: closest.showsRecord } : null;
  }

  getResourceStatistics(): ResourceStatistics {
    const { resources, unassigned, pathCount } = this.api;
    const operations = resources.flatMap((resource) => Object.values(resource.operations));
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

async function fetchApi(source: string, fetchDocument: (url: string) => Promise<Response>): Promise<ApiDescription> {
  const url = new URL(source, document.baseURI).href;
  const response = await fetchDocument(url);
  if (!response.ok) throw new Error(`Failed to fetch OpenAPI document: ${response.statusText || response.status}`);
  return describeApi(readDocumentText(await response.text()), url);
}

function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}
