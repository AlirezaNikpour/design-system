# Agency Design System Monorepo

Production frontend design system and component platform built with Astro 7, TypeScript (strict), CSS Modules, semantic design tokens, and shared content adapters.

## Packages and Apps

- `packages/tokens` (`@agency/tokens`): Canonical TypeScript tokens, CSS primitives/semantics, 4 themes (`default`, `dark`, `client-x`, `client-y`), and JSON token catalog.
- `packages/content` (`@agency/content`): Zod v4 content schemas, injected-provider Markdown adapter, and REST/GraphQL CMS adapters.
- `packages/components` (`@agency/components`): Layered Astro UI primitives (`ui/`), compositions (`blocks/`), and page sections (`sections/`).
- `apps/reference` (`@agency/reference`): Interactive reference documentation, component playground, token explorer, and repository structure explorer.

## Architectural Rules

1. **Token discipline**: Components and pages consume semantic CSS tokens (`var(--color-primary)`, `var(--space-4)`, etc.) exclusively. Stylelint rejects hardcoded colors, spacing, radii, shadows, fonts, z-index values, and `--primitive-*` leaks.
2. **Component layers**: `ui` -> tokens only; `blocks` -> `ui` + tokens; `sections` -> `blocks` + `ui` + tokens. Enforced via `dependency-cruiser` and `scripts/check-boundaries.mjs`.
3. **Content boundary**: Shared packages never import `astro:content`.

## Commands

```bash
pnpm install
pnpm build:packages
pnpm lint
pnpm typecheck
pnpm check:boundaries
pnpm test
```
