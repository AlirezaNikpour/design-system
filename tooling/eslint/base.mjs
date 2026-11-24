import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';

export function createBaseConfig({ extraIgnores = [] } = {}) {
  return tseslint.config(
    {
      ignores: [
        '**/node_modules/**',
        '**/dist/**',
        '**/.astro/**',
        '**/playwright-report/**',
        '**/test-results/**',
        'packages/tokens/src/generated/**',
        'apps/reference/src/generated/**',
        ...extraIgnores,
      ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    ...astro.configs.recommended,
    {
      languageOptions: {
        globals: {
          ...globals.node,
          ...globals.browser,
        },
      },
      rules: {
        '@typescript-eslint/no-unused-vars': [
          'error',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
          },
        ],
        '@typescript-eslint/consistent-type-imports': [
          'error',
          {
            prefer: 'type-imports',
            fixStyle: 'inline-type-imports',
          },
        ],
      },
    },
    {
      files: ['**/*.cjs'],
      rules: {
        '@typescript-eslint/no-require-imports': 'off',
      },
    },
    {
      // Enforce clean architectural imports: no astro:content inside shared packages
      files: ['packages/**/*.{ts,tsx,astro,mjs,js}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'astro:content',
                message:
                  'Shared packages must not depend on astro:content. Pass an injected provider to @agency/content instead.',
              },
            ],
            patterns: [
              {
                group: ['@agency/components/*', '@agency/content/*'],
                message:
                  'Avoid deep imports into sibling packages; import from the public package entrypoint.',
              },
            ],
          },
        ],
      },
    },
  );
}
