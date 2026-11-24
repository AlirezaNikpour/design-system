# @agency/components

Layered, token-driven Astro UI primitives, blocks, and page sections shipped natively as `.astro` components with CSS Modules and strict TypeScript props.

## Architectural Layers

- `ui/`: Small primitives (`Button`, `Card`). May only depend on `@agency/tokens` and `ui/`.
- `blocks/`: Composed units (`MediaCard`). May depend on `ui/` and `@agency/tokens`.
- `sections/`: Page-level sections (`Hero`, `FAQ`, `CtaBanner`). May depend on `blocks/`, `ui/`, and `@agency/tokens`.

## Installation

```bash
pnpm add @agency/components @agency/tokens
```

## Public API

```astro
---
import '@agency/tokens/tokens.css';
import { Button, Card, MediaCard, Hero, FAQ, CtaBanner } from '@agency/components';
---
```

Deep imports into `@agency/components/*` internal files are disallowed; import exclusively from `@agency/components`.

## Generating a New Component

From the `design-system` root:

```bash
pnpm new:component Badge --type ui
pnpm new:component FeatureItem --type blocks
pnpm new:component Pricing --type sections
```

## Development Commands

```bash
pnpm --filter @agency/components check
pnpm --filter @agency/components test
```
