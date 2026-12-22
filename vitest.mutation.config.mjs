const PRODUCT = 'packages/openapi-rest-admin';
const API = 'src/shared/api';
const API_UNITS = {
  'api-document': ['OpenAPIDocumentParser.ts', 'openapi/readDocument.ts', 'openapi/SchemaReader.ts', 'openapi/servers.ts', 'openapi/types.ts', 'openapi/pointer.ts', 'openapi/contentForm.ts', 'openapi/identifier.ts', 'openapi/index.ts'],
  'api-places': ['openapi/PlaceFinder.ts', 'openapi/addresses.ts'],
  'api-lists': ['openapi/listShape.ts', 'openapi/pagination.ts', 'openapi/describeResource.ts', 'listOptions.ts'],
  'api-resources': ['openapi/inferResources.ts', 'openapi/placeActions.ts', 'openapi/describeErrors.ts'],
  'api-rules': ['openapi/AdapterRules.ts', 'openapi/adapter.ts'],
  'api-read': ['openapi/readApi.ts', 'openapi/titles.ts'],
};
const PROJECTS = {
  ...Object.fromEntries(['api-rest', ...Object.keys(API_UNITS)].map((unit) => [unit, PRODUCT])),
  'features-editing': PRODUCT,
  'features-records': PRODUCT,
  'features-rest': PRODUCT,
  interface: PRODUCT,
  site: 'apps/site',
  console: 'apps/console',
};
const READ_EVERY_PRESET_DOCUMENT = ['scripts/__tests__/matrix.test.ts', 'src/shared/config/__tests__/presets.test.ts'];

export const UNITS = Object.keys(PROJECTS);

export function apiParts(unit) {
  const named = Object.values(API_UNITS).flat();
  if (unit === 'api-rest') return [`${API}/**/*.{ts,tsx}`, ...named.map((file) => `!${API}/${file}`)];
  return API_UNITS[unit]?.map((file) => `${API}/${file}`);
}

export function projectOf(unit) {
  if (!Object.hasOwn(PROJECTS, unit)) throw new Error(`Set MUTATE_UNIT to one of ${UNITS.join(', ')}.`);
  return PROJECTS[unit];
}

const root = projectOf(process.env.MUTATE_UNIT);

export default {
  test: {
    projects: [{ extends: `${root}/vitest.config.ts`, root, test: { exclude: ['**/node_modules/**', '**/dist/**', ...READ_EVERY_PRESET_DOCUMENT] } }],
  },
};
