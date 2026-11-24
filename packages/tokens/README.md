# @agency/tokens

Canonical design tokens, CSS custom properties, theme files, and machine-readable token catalog for the agency design system.

## Architecture

1. **Primitive tokens** (`src/tokens/primitives.ts`): raw color palettes, fluid `clamp()` typography steps, spacing, radii, shadows, z-index layers, and motion primitives.
2. **Semantic tokens** (`src/tokens/semantic.ts`): role-based tokens (`--color-primary`, `--color-surface`, `--space-4`, etc.) consumed exclusively by components and pages.
3. **Themes** (`src/tokens/themes.ts`): complete semantic mappings for `default`, `dark`, `client-x` (sample editorial theme), and `client-y` (sample SaaS theme).

All CSS files (`src/generated/*.css`, `src/themes/*.css`), inline preview CSS strings, and `src/generated/tokens-catalog.json` are generated from those canonical TypeScript definitions.

## Installation

```bash
pnpm add @agency/tokens
```

## Public API

- `@agency/tokens` — `PRIMITIVE_TOKENS`, `SEMANTIC_TOKEN_SCHEMA`, `THEME_DEFINITIONS`, `TOKEN_CATALOG`, `PRIMITIVES_CSS`, `SEMANTIC_CSS`, `THEME_CSS_BY_ID`
- `@agency/tokens/tokens.css` — combined primitive + default semantic tokens
- `@agency/tokens/primitives.css` — primitive variables only
- `@agency/tokens/semantic.css` — semantic defaults only
- `@agency/tokens/themes/default.css` — default light theme
- `@agency/tokens/themes/dark.css` — dark slate theme
- `@agency/tokens/themes/client-x.css` — sample Client X theme
- `@agency/tokens/themes/client-y.css` — sample Client Y theme
- `@agency/tokens/catalog` — machine-readable JSON catalog

## Usage

```css
@import '@agency/tokens/tokens.css';
@import '@agency/tokens/themes/client-x.css';
```

Set `data-theme="client-x"` on `<html>` (or on any scoped preview container).

## Development Commands

```bash
pnpm --filter @agency/tokens build
pnpm --filter @agency/tokens typecheck
pnpm --filter @agency/tokens test
```
