const PRODUCT = 'packages/openapi-rest-admin';
const PROJECTS = { api: PRODUCT, features: PRODUCT, interface: PRODUCT, site: 'apps/site', console: 'apps/console' };
const READ_EVERY_PRESET_DOCUMENT = ['scripts/__tests__/matrix.test.ts', 'src/shared/config/__tests__/presets.test.ts'];

export function projectOf(unit) {
  if (!Object.hasOwn(PROJECTS, unit)) throw new Error(`Set MUTATE_UNIT to one of ${Object.keys(PROJECTS).join(', ')}.`);
  return PROJECTS[unit];
}

const root = projectOf(process.env.MUTATE_UNIT);

export default {
  test: {
    projects: [{ extends: `${root}/vitest.config.ts`, root, test: { exclude: ['**/node_modules/**', '**/dist/**', ...READ_EVERY_PRESET_DOCUMENT] } }],
  },
};
