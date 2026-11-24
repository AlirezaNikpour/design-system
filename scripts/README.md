# Workspace Scripts

- `check-boundaries.mjs`: Verifies architectural layer rules and import boundaries across `.astro` and TypeScript files.
- `new-component.mjs` (Stage 3): CLI component generator (`pnpm new:component Name --type ui|blocks|sections`).
- `build-structure.mjs` (Stage 6): Build-time workspace scanner for the structure explorer.
- `verify-consumer.mjs` (Stage 7): Packs `@agency/*` tarballs and verifies clean installation and build inside `project-starter`.
