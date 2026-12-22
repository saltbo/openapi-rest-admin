import { inferResources } from './inferResources';
import { readApi } from './readApi';
import type { SourceDocument } from './readDocument';
import { SchemaReader } from './SchemaReader';
import type { ApiModel, DocumentProblem, ResourceMap } from './types';

export { matchPath } from './addresses';
export { fillServer } from './servers';
export { readDocumentObject, readDocumentText } from './readDocument';
export type * from './types';

export interface ApiDescription extends ApiModel, ResourceMap {
  problems: DocumentProblem[];
}

export function describeApi(document: SourceDocument, documentUrl: string | null): ApiDescription {
  const reader = new SchemaReader(document.root);
  const api = readApi(document, reader, documentUrl);
  return { ...api, ...inferResources(api.operations, reader), problems: reader.problems };
}
