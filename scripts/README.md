# Workspace Scripts

Workspace automation scripts for architectural boundary checks, repository structure scanning, Lighthouse auditing, package validation, and consumer verification.

- `check-boundaries.mjs`: Verifies architectural layer rules and import boundaries across `.astro` and TypeScript files.
- `build-structure.mjs`: Build-time workspace scanner emitting `apps/reference/src/generated/structure.json`.
- `run-lighthouse.mjs`: Measures Performance, Accessibility, Best Practices, and SEO (`>= 95` gate) on built static output.
- `validate-packages.mjs`: Packs `@agency/*` tarballs and verifies required artifacts without test/story leaks.
- `verify-consumer.mjs`: Packs remaining `@agency/*` tarballs and verifies clean installation inside a consumer starter.
