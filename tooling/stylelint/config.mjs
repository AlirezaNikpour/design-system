import noHardcodedTokens from './no-hardcoded-tokens.mjs';

/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard'],
  plugins: [noHardcodedTokens],
  ignoreFiles: [
    '**/node_modules/**',
    '**/dist/**',
    '**/.astro/**',
    'packages/tokens/src/generated/**',
    'packages/tokens/src/themes/**',
  ],
  rules: {
    'agency/require-semantic-tokens': true,
    // CSS Modules use camelCase class names exported cleanly as JS identifiers
    'selector-class-pattern': null,
    // Allow :global(...) in CSS Modules for Astro/theme integration
    'selector-pseudo-class-no-unknown': [
      true,
      {
        ignorePseudoClasses: ['global', 'local'],
      },
    ],
    // Preserve clear custom property groups in token-driven rules
    'custom-property-empty-line-before': null,
    'declaration-empty-line-before': null,
  },
};
