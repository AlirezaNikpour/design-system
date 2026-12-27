/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Prevent circular dependencies across packages and the app.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'content-no-astro-deps',
      severity: 'error',
      comment: '@agency/content must not depend on apps or astro:content.',
      from: { path: '^packages/content/' },
      to: { path: '^apps/|^astro:content$' },
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    exclude: {
      path: '(^|/)dist/|(^|/)\\.astro/|(^|/)coverage/|(^|/)test/fixtures/',
    },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
