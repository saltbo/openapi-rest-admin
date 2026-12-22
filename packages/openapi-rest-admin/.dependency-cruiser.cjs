const root = '^packages/openapi-rest-admin/src';

module.exports = {
  forbidden: [
    {
      name: 'shared-imports-only-shared',
      severity: 'error',
      from: { path: `${root}/shared/` },
      to: { path: `${root}/(app|routes|features)/` },
    },
    {
      name: 'features-import-other-features-through-their-index',
      severity: 'error',
      from: { path: `${root}/features/([^/]+)/` },
      to: { path: `${root}/features/`, pathNot: [`${root}/features/$1/`, `${root}/features/[^/]+/index\\.ts$`] },
    },
    {
      name: 'features-do-not-import-pages',
      severity: 'error',
      from: { path: `${root}/features/` },
      to: { path: `${root}/(app|routes)/` },
    },
    {
      name: 'pages-import-features-through-their-index',
      severity: 'error',
      from: { path: `${root}/(app|routes)/` },
      to: { path: `${root}/features/`, pathNot: `${root}/features/[^/]+/index\\.ts$` },
    },
    {
      name: 'the-api-is-imported-through-its-index',
      severity: 'error',
      from: { path: `${root}/(app|routes|features)/`, pathNot: '/__tests__/' },
      to: { path: `${root}/shared/api/`, pathNot: `${root}/shared/api/index\\.ts$` },
    },
    {
      name: 'imports-resolve',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: '\\.css\\?inline$' },
    },
    { name: 'no-cycles', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'packages/openapi-rest-admin/tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['types', 'import', 'default'] },
  },
};
