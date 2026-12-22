import { projectOf } from './vitest.mutation.config.mjs';

const unit = process.env.MUTATE_UNIT;
const project = projectOf(unit);
const PRODUCT = { api: 'src/shared/api/**', features: 'src/features/**' };
const within = {
  api: [PRODUCT.api],
  features: [PRODUCT.features],
  interface: ['src/**', ...Object.values(PRODUCT).map((part) => `!${part}`)],
};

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
    ...(within[unit] ?? ['{src,scripts}/**']).map((part) => part.replace(/^(!?)(.*)$/, `$1${project}/$2/*.{ts,tsx}`)),
    '!**/__tests__/**',
    '!**/*.d.ts',
    '!**/shared/lib/language/{en,zh-CN}.ts',
  ],
  coverageAnalysis: 'perTest',
  disableBail: true,
  ignorePatterns: ['/docs', '/e2e', '/spec', '/integrations', '/apps/site/dist', '**/reports', '/test-results', '.wrangler'],
  concurrency: 4,
  reporters: ['json', 'clear-text', 'progress'],
  clearTextReporter: { logTests: false, reportTests: false, reportMutants: false },
  jsonReporter: { fileName: `reports/mutation/${unit}.json` },
  tempDirName: `.stryker-tmp-${unit}`,
};
