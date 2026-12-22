import { apiParts, projectOf } from './vitest.mutation.config.mjs';

const unit = process.env.MUTATE_UNIT;
const project = projectOf(unit);
const SOURCE = '*.{ts,tsx}';
const within = {
  'features-editing': [`src/features/editing/**/${SOURCE}`],
  'features-records': [`src/features/records/**/${SOURCE}`],
  'features-rest': [`src/features/**/${SOURCE}`, `!src/features/editing/**/${SOURCE}`, `!src/features/records/**/${SOURCE}`],
  interface: [`src/**/${SOURCE}`, `!src/features/**/${SOURCE}`, `!src/shared/api/**/${SOURCE}`],
};
const parts = apiParts(unit) ?? within[unit] ?? [`{src,scripts}/**/${SOURCE}`];

const isStyle = ({ node }) =>
  (node.type === 'JSXAttribute' && /^class(es|Name)$/.test(node.name.name)) || (node.type === 'CallExpression' && ['cn', 'cva'].includes(node.callee.name));

export const strykerPlugins = [
  { kind: 'Ignore', name: 'styles', value: { shouldIgnore: (path) => (isStyle(path) ? 'Unit tests do not check how it looks.' : undefined) } },
];

export default {
  packageManager: 'pnpm',
  plugins: ['@stryker-mutator/vitest-runner', import.meta.url],
  ignorers: ['styles'],
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.mutation.config.mjs', related: false },
  mutate: [
    ...parts.map((part) => part.replace(/^(!?)/, `$1${project}/`)),
    '!**/__tests__/**',
    '!**/*.d.ts',
    '!**/shared/lib/language/{en,zh-CN}.ts',
  ],
  coverageAnalysis: 'perTest',
  disableBail: true,
  ignorePatterns: ['/e2e', '/spec', '/integrations', '/apps/site/dist', '**/reports', '/test-results', '.wrangler'],
  concurrency: 4,
  reporters: ['json', 'clear-text', 'progress'],
  clearTextReporter: { logTests: false, reportTests: false, reportMutants: false },
  jsonReporter: { fileName: `reports/mutation/${unit}.json` },
  tempDirName: `.stryker-tmp-${unit}`,
};
