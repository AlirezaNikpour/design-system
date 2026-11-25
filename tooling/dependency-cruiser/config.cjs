/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Prevent circular dependencies across packages and components.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'tokens-no-workspace-deps',
      severity: 'error',
      comment: '@agency/tokens must remain a pure leaf package.',
      from: { path: '^packages/tokens/' },
      to: { path: '^packages/(components|content)/|^apps/' },
    },
    {
      name: 'content-no-component-or-astro-deps',
      severity: 'error',
      comment: '@agency/content must not depend on components, apps, or astro:content.',
      from: { path: '^packages/content/' },
      to: { path: '^packages/components/|^apps/|^astro:content$' },
    },
    {
      name: 'ui-cannot-depend-on-blocks-or-sections',
      severity: 'error',
      comment: 'UI primitives may only depend on other UI primitives and @agency/tokens.',
      from: { path: '^packages/components/src/ui/' },
      to: { path: '^packages/components/src/(blocks|sections)/|^apps/' },
    },
    {
      name: 'blocks-cannot-depend-on-sections',
      severity: 'error',
      comment: 'Blocks may depend on UI primitives and tokens, never sections.',
      from: { path: '^packages/components/src/blocks/' },
      to: { path: '^packages/components/src/sections/|^apps/' },
    },
    {
      name: 'sections-cannot-depend-on-apps',
      severity: 'error',
      comment: 'Sections must remain reusable and never import from apps.',
      from: { path: '^packages/components/src/sections/' },
      to: { path: '^apps/' },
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
