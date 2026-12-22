module.exports = {
  forbidden: [
    {
      name: 'apps-use-the-public-entry',
      severity: 'error',
      from: { path: '^apps/' },
      to: {
        path: '^packages/',
        pathNot: '^packages/openapi-rest-admin/(index\\.js|index\\.d\\.ts)$',
      },
    },
    {
      name: 'app-imports-resolve',
      severity: 'error',
      from: { path: '^apps/' },
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', '^packages/'] },
    exclude: { path: '^apps/[^/]+/(dist|\\.wrangler)/' },
    tsConfig: { fileName: 'apps/site/tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['types', 'import', 'default'] },
  },
};
