module.exports = {
  forbidden: [
    {
      name: 'site-uses-the-public-entry',
      severity: 'error',
      from: { path: '^apps/' },
      to: {
        path: '^packages/',
        pathNot: '^packages/openapi-rest-admin/(index\\.js|index\\.d\\.ts|dist/assets/openapi-rest-admin\\.css)$',
      },
    },
    {
      name: 'site-imports-resolve',
      severity: 'error',
      from: { path: '^apps/' },
      to: { couldNotResolve: true, pathNot: '^openapi-rest-admin/dist/assets/openapi-rest-admin\\.css$' },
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
