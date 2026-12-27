# Guide D: Understanding a Project with Atlas

Atlas (the site home at `/`) turns any project folder into an interactive 3D map with plain-language explanations. Use it to onboard onto a client repo, review an unfamiliar codebase, or find where to make a change before opening an editor.

Everything runs in your browser. Source files are read locally, analyzed in a Web Worker, and cached in IndexedDB on your machine. Nothing is uploaded unless you explicitly send a question to an AI provider you configured yourself (see section 5).

## 1. Load a Project

Open `/` and choose **Load project** (or drop a folder anywhere on the page). To try the built-in sample first, open `/?demo`. To load your own project, choose **Load project** and either:

- **Choose a GitHub repository**: when you are signed in with GitHub, Load project lists the repositories you can access. Mapping downloads that archive for this session. Atlas does not store the files. Private repositories appear after you grant the `repo` scope (see [Auth setup](./auth-setup.md)).
- **Drop a folder** (or pick one): the whole tree is read on this device, keeping relative paths.
- **Drop a ZIP**: for example a GitHub "Download ZIP" of a private repo. A single shared top-level folder (`my-repo-main/`) is stripped automatically.
- **Import a snapshot** (`.atlas.json`): a previously exported analysis with no source code (see section 6).

The reader skips dependency and build output (`node_modules`, `vendor`, `.dart_tool`, `__pycache__`, `.git`, `dist`, `build`, `target`, `.astro`, `.next`, `.svelte-kit`, `.vercel`, `coverage`, lockfiles, test reports and similar), binary assets, and any text file over 512 KB. Projects are capped at 15,000 files so an accidental drop of a home folder cannot freeze the tab.

The last project you loaded is restored automatically on your next visit (marked **Your project · restored**).

## 2. Read the Map

Atlas opens in **Flow**. Choose **Project tour** here or in Story. **How it works** follows a sample chain of file references, prioritizing a request that matches a server address. **Checks** lists automated tests when present. The numbered stops are a reading order, not a recording. Use the linked paths to explore a branch, **Back** to return, or **Open file** to select the file in the Inspector.

**Deployment** appears when Atlas finds delivery files. It can trace simple Docker commands in GitHub Actions or GitLab CI and GitHub's Docker build action to a recipe, directly or through a Compose service. A Dockerfile lists build steps; `EXPOSE` alone does not make a port reachable. Compose describes shared networks, existing external networks, and ports forwarded from the host. The **Ship** map connects groups when one references another. Atlas does not run scripts, expand variables, merge multiple Compose files, or check live infrastructure. Reload the source project to get this detail for older snapshots.

Three linked maps share one selection:

| View       | Shows                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| **Flow**   | Files grouped by their jobs. Lines and pulses follow references between groups.                                    |
| **Galaxy** | Every file as a point, clustered by role (route, layout, section, component, content, config…). Edges are imports. |
| **Tree**   | The folder hierarchy in 3D. Click a folder to collapse or expand it.                                               |

The compact switcher at the top of the map keeps **Flow**, **Galaxy**, and **Tree** one click away. Open **Views** for the rest, grouped by the question each view answers. Atlas also reads the project kind, facets, and capabilities, then recommends higher views for that reading. **Purpose**, **Start**, **Outcome**, **Layering**, **Change**, and **Interfaces** work on any project. Other views cover promise, first run, integrations, release, schedule, sync, device, money, safety, experiment, topology, invariants, performance, evolution, workshop, locale, tenancy, compliance, feedback, assumptions, decisions, privacy, quality, events, runbooks, coupling, tension, config, human steps, and compatibility, plus the earlier brief, plan, trust, lineage, and ship maps. The Story panel asks the questions that fit this project and opens the view that answers each one. Atlas reads many project kinds, including Laravel, Rails, Django, Shopify, Terraform, Kubernetes, marketplaces, games, charts, wallets, interpreters, and mixed trees, and still builds a useful map when the kind is unclear.

Click any point to fly the camera to it and highlight its direct connections. Press **Escape** to clear the selection and reframe the whole project. Drag to orbit, scroll to zoom.

The left panel is an accessible tree list with search (`#atlas-search`). It mirrors the 3D views and is fully keyboard operable: arrow keys move, **Home**/**End** jump, **Enter** opens a file or toggles a folder.

If WebGL is unavailable, or you add `?webgl=0` to the URL, Atlas shows a 2D map with the same selection and panels. Reduced-motion preferences disable camera flights and particle effects.

### Other languages and deployment

Atlas reads more than JavaScript sites. Drop a PHP, Flutter, Python, Go, Rust, Ruby, Java, Kotlin, .NET, Swift, or Elixir project and the map uses that stack's conventions:

- **PHP**: Composer, Laravel, Symfony, WordPress, Drupal, CakePHP, and Slim. Controllers, routes, Blade views, models, and migrations get their own roles. `use` statements become import edges.
- **Flutter and Dart**: screens, widgets, and `package:` imports. React Native and Expo are recognized the same way.
- **Python**: Django, Django REST framework, FastAPI, and Flask, including `urls.py`, views, models, and templates.
- **Go, Rust, Ruby on Rails, Spring Boot, ASP.NET, Android, and Phoenix** when their manifests or familiar folders are present.

The **Story** panel groups those findings (language, framework, data, hosting, tooling) and adds a **Hosting and deploy** plan. Each card is one target — a container, a host, a pipeline, or infrastructure — with the files that configure it. Open a file to see it on the map. When Atlas infers the architecture (the project docs do not already describe a flow), a **Ship** stage is added at the end of the flow view.

Atlas only describes how the project is built and hosted. It does not deploy it.

## 3. Inspect a File

The right panel has three tabs:

- **Inspector**: what the file is (its role and a one-paragraph explanation), size, imports, dependents, external packages, exports, and a syntax-highlighted code preview behind **Show source**. Neighbour buttons jump to connected files. Design-system components link to their documentation page.
- **Story**: a generated overview of the whole project: detected stack, layer breakdown, request flow, routes, and hotspots (the files most other files depend on, which are the riskiest to change).
- **Ask AI**: optional, see section 5.

Every selection updates the URL (`/#path=src/components/Hero.astro`), so you can share a link that opens on the exact file you are discussing.

## 4. Scan from the Command Line

The same analysis engine (`@agency/atlas`) runs in Node:

```bash
pnpm atlas:scan ../client-project
pnpm atlas:scan ../client-project --out manifest.json
pnpm atlas:scan ../client-project --json
```

The summary prints the detected stack, hosting plan, role counts, request flow, routes, and hotspots. It is useful in reviews and for checking that the analyzer understands a project's conventions before demoing it.

## 5. Optional AI Explanations (Bring Your Own Key)

The rule-based explanations work offline. An administrator can open **AI settings** and pick a provider:

- **OpenAI** (default model `gpt-4.1-mini`)
- **Anthropic** (default model `claude-3-5-haiku-latest`)
- **OpenAI-compatible**: any endpoint that speaks the chat completions API, such as a local Ollama server at `http://localhost:11434/v1` (no key required)

Your key is kept in `sessionStorage` and disappears when the tab closes. Persisting it to `localStorage` is a separate opt-in. Before anything is sent, a consent preview shows the exact text (file paths, summaries and any code excerpts) and the host it will go to. Use **Explain with AI** in the Inspector for one file, or **Ask AI** for questions about the whole project (**Ctrl/Cmd + Enter** sends).

## 6. Share Without Source Code

**Export snapshot** downloads an `.atlas.json` file containing the analysis (structure, roles, edges, explanations) but no file contents. Teammates can import it to explore the same map; **Show source** reports that the source is not available.

**Access grants** share a mapped GitHub project with another person. Open **Share** on a repository you mapped and enter their email. After they sign in with that address, the project is listed under **Shared with you** and they can map it. Atlas fetches the archive with your GitHub connection for people you invited, and does not keep a copy. **Revoke** removes that access.

## 7. Working on the Analyzer

- Engine: `packages/atlas/src` (`analyze.ts` orchestrates; `roles.ts`, `stack.ts`, `flow.ts`, `explain.ts` and `story.ts` produce the human-readable layer).
- Browser app: `apps/reference/src/components/atlas` (zustand store, ingest, workers, R3F scenes in `scene/`, AI client in `ai/`).
- Tests: `pnpm test` covers the engine (`packages/atlas/test`) and client layouts; `tests/e2e/structure.spec.ts` covers folder and ZIP ingest, cache restore, deep links, keyboard navigation and the 2D fallback.

When you add a new framework convention, add a fixture to the engine tests, then run `pnpm atlas:scan` against a real project that uses it to confirm the roles and flow read naturally.
