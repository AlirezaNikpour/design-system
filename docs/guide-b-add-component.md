# Guide B: Adding a New Component to `@agency/components`

This guide explains how to scaffold, style, test, document, and publish a new reusable component in `design-system`.

## 1. Choose the Right Architectural Layer

- `ui`: Atomic primitives (`Button`, `Card`). May only import CSS tokens (`@agency/tokens`) and other `ui/` primitives.
- `blocks`: Reusable multi-element units (`MediaCard`). May import `ui/` primitives and tokens.
- `sections`: Full page bands (`Hero`, `FAQ`, `CtaBanner`). May import `blocks/`, `ui/`, and tokens.

Boundary compliance is enforced automatically by `pnpm check:boundaries`.

## 2. Scaffold with the Component Generator

Run from `design-system/`:

```bash
pnpm new:component Badge --type ui
```

This creates `packages/components/src/ui/Badge/` containing:

- `Badge.astro` (strict `Props` TypeScript interface + JSDoc comments)
- `Badge.module.css` (semantic CSS custom properties only)
- `Badge.story.ts` (default + variant stories + `expectedTabOrder`)
- `Badge.test.ts` (Vitest + `astro/container` unit tests)
- `index.ts` (barrel re-export)

And registers the public export in `packages/components/src/index.ts`.

## 3. Author Token-Compliant CSS & Accessible Markup

- Use **only** semantic tokens (`var(--color-primary)`, `var(--color-surface-raised)`, `var(--space-2)`, `var(--radius-full)`, etc.) in `Badge.module.css`. Stylelint will reject raw hex values, pixel sizes, or `--primitive-*` variables.
- Ensure keyboard focus indicators use `var(--color-focus-ring)` and verify tab stops in `Badge.story.ts` (`expectedTabOrder`).
- Document every prop in `export interface Props` using JSDoc comments so `apps/reference` displays crisp descriptions via `ts-morph` AST extraction.

## 4. Verify Reference Auto-Discovery & Quality Gates

Rebuilding automatically picks up the new component in `/components/badge`, `/stories/badge`, `/structure`, search, and Playwright accessibility/keyboard/visual suites:

```bash
pnpm lint
pnpm typecheck
pnpm check:boundaries
pnpm test
pnpm build
pnpm test:e2e
```

If visual baselines intentionally expand for the new component story, commit updated Playwright baselines:

```bash
pnpm test:visual:update
```

## 5. Publish a Package Update

Record a Changeset and run the release pipeline:

```bash
pnpm changeset
```

Merging to `main` triggers `.github/workflows/release.yml`, which versions packages via Changesets and publishes updated `@agency/*` tarballs to GitHub Packages.
