import { readAdaptation, refuseCredentials } from './adapter';
import { inferResources } from './inferResources';
import { RAW_MEDIA_TYPE, readApi } from './readApi';
import type { SourceDocument } from './readDocument';
import { SchemaReader } from './SchemaReader';
import type { ApiModel, DocumentProblem, ResourceMap } from './types';

export { isUnder, matchPath, recordParametersOf } from './addresses';
export { isPagingParameter } from './pagination';
export { fillServer } from './servers';
export { parseText, readDocumentObject, readDocumentText } from './readDocument';
export { AdapterError } from './adapter';
export { describeErrors } from './describeErrors';
export type * from './types';
export { RAW_MEDIA_TYPE };
export { hasList } from './types';

export interface ApiDescription extends ApiModel, ResourceMap {
  problems: DocumentProblem[];
}

export function describeApi(document: SourceDocument, documentUrl: string | null, adapter?: unknown): ApiDescription {
  const adaptation = readAdaptation(document.source, adapter);
  const reader = new SchemaReader(document.root);
  const api = readApi(document, reader, documentUrl, adaptation.securitySchemes);
  refuseCredentials(adaptation, api.securitySchemes);
  return { ...api, ...inferResources(api.operations, reader, adaptation), problems: reader.problems };
}
