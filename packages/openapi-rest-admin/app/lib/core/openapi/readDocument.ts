import { upgrade } from '@scalar/openapi-upgrader';
import { CORE_SCHEMA, load, mergeTag } from 'js-yaml';

const YAML_SCHEMA = CORE_SCHEMA.withTags(mergeTag);

export interface SourceDocument {
  specVersion: string;
  root: Record<string, any>;
  source: Record<string, any>;
}

export function readDocumentText(text: string): SourceDocument {
  return readDocumentObject(parseText(text));
}

export function parseText(text: string): unknown {
  const source = text.trim();
  return source.startsWith('{') ? JSON.parse(source) : load(source, { schema: YAML_SCHEMA });
}

export function readDocumentObject(document: unknown): SourceDocument {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new Error('Invalid OpenAPI document: must be an object');
  }
  const root = document as Record<string, any>;
  const version = root.swagger ?? root.openapi;
  if (version === undefined) {
    throw new Error('Invalid OpenAPI document: missing version field');
  }
  const specVersion = typeof version === 'number' ? version.toFixed(1) : String(version);
  if (!(root.swagger === undefined ? /^3\.[012](\.|$)/ : /^2\.0$/).test(specVersion)) {
    throw new Error(`Invalid OpenAPI document: version ${specVersion} is not supported`);
  }
  if (!root.info?.title || root.info.version === undefined) {
    throw new Error('Invalid OpenAPI document: missing required info fields');
  }
  if (!root.paths || typeof root.paths !== 'object') {
    throw new Error('Invalid OpenAPI document: missing or invalid paths');
  }
  const versioned = root.swagger === undefined ? { ...root, openapi: specVersion } : { ...root, swagger: specVersion };
  return { specVersion, source: root, root: upgrade(versioned, '3.1') as Record<string, any> };
}
