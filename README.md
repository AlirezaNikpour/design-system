# Project Atlas

**Project Atlas** maps any codebase you drop in — folder or ZIP — as an interactive 3D graph with plain-language explanations. Everything runs in the browser: Web Workers, IndexedDB cache, optional BYOK AI. Nothing uploads unless you explicitly send a question to a provider you configured.

**Live:** [atlas-alirezanikpours-projects.vercel.app](https://atlas-alirezanikpours-projects.vercel.app/) · legacy alias [design-system-reference-tau.vercel.app](https://design-system-reference-tau.vercel.app/) (remove when GitHub OAuth is updated)

## What it does

- **Galaxy** — files as stars, colored by role, linked by imports
- **Tree** — folder hierarchy in 3D with a searchable file list
- **Flow** — architecture layers with a step-by-step guide
- **CLI** — `pnpm atlas:scan <folder>` prints stack, routes, flow, and hotspots

See [Guide D](./docs/guide-d-atlas.md) for the full walkthrough.

## Run locally

```bash
pnpm install
pnpm dev          # opens Atlas at http://localhost:4321/
```

Scan any project on disk:

```bash
pnpm atlas:scan C:\path\to\your-app
```

Append `?demo` to the URL to load a built-in sample of this repository.

---

## Workspace

| Package           | Purpose                           |
| ----------------- | --------------------------------- |
| `@agency/atlas`   | Analysis engine (Node + browser)  |
| `@agency/content` | Content adapters & schemas        |
| `apps/reference`  | Site that hosts **Project Atlas** |

## Common commands

```bash
pnpm build
pnpm test
pnpm test:e2e
pnpm test:lighthouse
pnpm atlas:scan <folder>
```

## Guides

- [Guide D: Understanding a Project with Atlas](./docs/guide-d-atlas.md)
