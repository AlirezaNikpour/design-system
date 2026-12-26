import { isEntryFile } from './lenses.ts';
import type {
  AtlasEdge,
  AtlasFile,
  AtlasPerspective,
  AtlasPerspectiveEdge,
  AtlasPerspectiveNode,
  AtlasProjectKind,
  AtlasProjectProfile,
} from './types.ts';

function groupEdges(
  edges: readonly AtlasEdge[],
  groupOf: (path: string) => string | undefined,
): AtlasPerspectiveEdge[] {
  const counts = new Map<string, AtlasPerspectiveEdge>();
  for (const edge of edges) {
    const from = groupOf(edge.from);
    const to = groupOf(edge.to);
    if (!from || !to || from === to) continue;
    const key = `${from}\0${to}`;
    const current = counts.get(key);
    if (current) current.count += 1;
    else counts.set(key, { from, to, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

function node(
  id: string,
  label: string,
  kind: string,
  files: string[],
  detail: string,
  weight = Math.max(files.length, 1),
): AtlasPerspectiveNode {
  return { id, label, kind, files: [...files], weight, detail };
}

function perspective(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  nodes: AtlasPerspectiveNode[],
  edges: AtlasPerspectiveEdge[],
): AtlasPerspective {
  return { id, label, summary, nodes, edges };
}

function take(
  files: readonly AtlasFile[],
  buckets: Array<{ id: string; label: string; kind: string; match: (file: AtlasFile) => boolean }>,
): { nodes: AtlasPerspectiveNode[]; groupOf: Map<string, string> } {
  const nodes: AtlasPerspectiveNode[] = [];
  const groupOf = new Map<string, string>();
  for (const bucket of buckets) {
    const matched = files.filter((file) => bucket.match(file) && !groupOf.has(file.path));
    if (matched.length === 0) continue;
    for (const file of matched) groupOf.set(file.path, bucket.id);
    nodes.push(
      node(
        bucket.id,
        bucket.label,
        bucket.kind,
        matched.map((file) => file.path),
        `${matched.length} file${matched.length === 1 ? '' : 's'}`,
        matched.reduce((sum, file) => sum + Math.max(file.lines, 1), 0),
      ),
    );
  }
  return { nodes, groupOf };
}

function named(file: AtlasFile, pattern: RegExp): boolean {
  return pattern.test(file.path) || pattern.test(file.name);
}

function fallback(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  files: readonly AtlasFile[],
  detail: string,
): AtlasPerspective {
  const sample = files.slice(0, 8).map((file) => file.path);
  return perspective(
    id,
    label,
    summary,
    sample.length > 0 ? [node('open', 'Open questions', 'other', sample, detail, sample.length)] : [],
    [],
  );
}

/** What job the project claims to do, from docs, entries, and public names. */
export function purposePerspective(
  files: readonly AtlasFile[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'claim',
      label: 'Stated purpose',
      kind: 'other',
      match: (file) =>
        /^(readme|about|overview|introduction)(\.|$)/i.test(file.name) ||
        file.path === 'package.json' ||
        file.path === 'pyproject.toml' ||
        file.path === 'Cargo.toml' ||
        file.path === 'go.mod',
    },
    {
      id: 'job',
      label: 'The job it does',
      kind: 'service',
      match: (file) =>
        file.role === 'route' ||
        file.role === 'api' ||
        /(^|\/)(cmd|bin|cli)\//.test(file.path) ||
        /^(main|app|server|cli|index)\./i.test(file.name),
    },
    {
      id: 'promise',
      label: 'Public names',
      kind: 'api',
      match: (file) => file.exportsList.length > 0 && file.dependents.length === 0,
    },
    {
      id: 'explain',
      label: 'How it explains itself',
      kind: 'other',
      match: (file) => file.role === 'doc' || file.role === 'content',
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'purpose',
      'Purpose',
      `Atlas reads this as ${profile.label.toLowerCase()}, but the files do not yet say what job it does.`,
      files,
      'No README, entry, or public export stood out.',
    );
  }
  const also =
    profile.facets && profile.facets.length > 0
      ? ` Atlas also reads it as ${profile.facets.slice(0, 3).join(', ')}.`
      : '';
  const sees =
    profile.capabilities && profile.capabilities.length > 0
      ? ` It also sees ${profile.capabilities.slice(0, 6).join(', ')}.`
      : '';
  return perspective(
    'purpose',
    'Purpose',
    `${profile.summary}${also}${sees} This view gathers the files that say what the project is for.`,
    nodes,
    groupEdges(
      files.flatMap((file) =>
        file.imports.map((to) => ({ from: file.path, to, kind: 'import' as const })),
      ),
      (path) => groupOf.get(path),
    ),
  );
}

/** What is load-bearing, and what is safer to edit. */
export function changePerspective(files: readonly AtlasFile[]): AtlasPerspective {
  const load = files
    .filter(
      (file) =>
        file.dependents.length >= 3 ||
        file.role === 'route' ||
        file.role === 'api' ||
        /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path),
    )
    .sort((a, b) => b.dependents.length - a.dependents.length);
  const generated = files.filter((file) =>
    /(^|\/)(generated|__generated__)\//i.test(file.path) || /\.(generated|g|pb)\./i.test(file.path),
  );
  const safer = files.filter(
    (file) =>
      (file.role === 'doc' ||
        file.role === 'test' ||
        file.role === 'content' ||
        file.role === 'style' ||
        /(^|\/)(examples?|stories)\//i.test(file.path)) &&
      !load.includes(file) &&
      !generated.includes(file),
  );
  const leaves = files.filter(
    (file) =>
      file.dependents.length === 0 &&
      file.role !== 'test' &&
      file.role !== 'doc' &&
      !load.includes(file) &&
      !generated.includes(file) &&
      !safer.includes(file),
  );
  const nodes: AtlasPerspectiveNode[] = [];
  if (load.length > 0) {
    nodes.push(
      node(
        'load',
        'Load-bearing',
        'risk',
        load.slice(0, 24).map((file) => file.path),
        'Entries and files many others import. A change here walks far.',
        load.reduce((sum, file) => sum + file.dependents.length + 1, 0),
      ),
    );
  }
  if (safer.length > 0) {
    nodes.push(
      node(
        'safer',
        'Safer to edit',
        'tooling',
        safer.slice(0, 24).map((file) => file.path),
        'Docs, tests, styles, and examples. Useful first edits for a newcomer.',
        safer.length,
      ),
    );
  }
  if (leaves.length > 0) {
    nodes.push(
      node(
        'leaves',
        'Leaves',
        'service',
        leaves.slice(0, 24).map((file) => file.path),
        'Files nothing else imports. Local changes usually stay local.',
        leaves.length,
      ),
    );
  }
  if (generated.length > 0) {
    nodes.push(
      node(
        'generated',
        'Do not hand-edit',
        'infra',
        generated.map((file) => file.path),
        'Generated files. Change the source that writes them.',
        generated.length,
      ),
    );
  }
  if (nodes.length === 0) {
    return fallback(
      'change',
      'Change',
      'What is load-bearing, and what is safer to edit.',
      files,
      'Atlas could not separate load-bearing files from leaves.',
    );
  }
  return perspective(
    'change',
    'Change',
    'Start with safer files. Treat load-bearing entries and shared modules as careful edits.',
    nodes,
    [],
  );
}

/** Files and folders that bind many parts together. */
export function couplingPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const hubs = files
    .filter((file) => file.imports.length + file.dependents.length >= 4)
    .sort(
      (a, b) => b.imports.length + b.dependents.length - (a.imports.length + a.dependents.length),
    );
  const cross = edges.filter((edge) => {
    const from = files.find((file) => file.path === edge.from);
    const to = files.find((file) => file.path === edge.to);
    return Boolean(from && to && from.cluster !== to.cluster);
  });
  const binders = new Set(cross.flatMap((edge) => [edge.from, edge.to]));
  const tight = files.filter(
    (file) => binders.has(file.path) && file.imports.length + file.dependents.length >= 2,
  );
  const nodes: AtlasPerspectiveNode[] = [];
  if (hubs.length > 0) {
    nodes.push(
      node(
        'hubs',
        'Hubs',
        'risk',
        hubs.slice(0, 20).map((file) => file.path),
        'Files that import many others or are imported by many others.',
        hubs.length,
      ),
    );
  }
  if (tight.length > 0) {
    nodes.push(
      node(
        'cross',
        'Cross-part binders',
        'service',
        tight.slice(0, 20).map((file) => file.path),
        `${cross.length} imports cross a folder or package boundary.`,
        tight.length,
      ),
    );
  }
  const local = files.filter(
    (file) =>
      file.imports.length + file.dependents.length > 0 &&
      !hubs.includes(file) &&
      !tight.includes(file),
  );
  if (local.length > 0) {
    nodes.push(
      node(
        'local',
        'Local clusters',
        'data',
        local.slice(0, 20).map((file) => file.path),
        'Files whose imports stay inside a smaller neighborhood.',
        local.length,
      ),
    );
  }
  if (nodes.length === 0) {
    return fallback(
      'coupling',
      'Coupling',
      'What is tightly bound, and what stays local.',
      files,
      'Atlas found few imports, so coupling is hard to read.',
    );
  }
  return perspective(
    'coupling',
    'Coupling',
    'Hubs and cross-part binders are where a change is most likely to spread.',
    nodes,
    groupEdges(edges, (path) =>
      hubs.some((file) => file.path === path)
        ? 'hubs'
        : tight.some((file) => file.path === path)
          ? 'cross'
          : local.some((file) => file.path === path)
            ? 'local'
            : undefined,
    ),
  );
}

/** Personal, sensitive, or regulated data. */
export function privacyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'personal',
      label: 'Personal data',
      kind: 'security',
      match: (file) =>
        named(file, /(user|profile|account|email|phone|address|ssn|passport|dob|pii|gdpr)/i) &&
        file.role !== 'test',
    },
    {
      id: 'health',
      label: 'Health or finance',
      kind: 'security',
      match: (file) => named(file, /(patient|diagnos|fhir|dicom|iban|card|ledger|kyc|aml)/i),
    },
    {
      id: 'track',
      label: 'Tracking',
      kind: 'data',
      match: (file) => named(file, /(analytic|telemetry|cookie|pixel|track|fingerprint)/i),
    },
    {
      id: 'consent',
      label: 'Consent and retention',
      kind: 'tooling',
      match: (file) => named(file, /(consent|privacy|retention|dsr|erasure|opt[-_]?out)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'privacy',
      'Privacy',
      'Where personal or sensitive data lives, and the files that govern it.',
      files,
      'Atlas did not find personal-data, tracking, or consent files.',
    );
  }
  return perspective(
    'privacy',
    'Privacy',
    'Personal data, tracking, and the consent or retention files around them.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Types, lint, tests, and CI as a quality surface. */
export function qualityPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'tests',
      label: 'Tests',
      kind: 'tooling',
      match: (file) => file.role === 'test',
    },
    {
      id: 'types',
      label: 'Types',
      kind: 'api',
      match: (file) =>
        file.ext === '.d.ts' ||
        named(file, /(tsconfig|py\.typed|mypy|pyright|jsconfig)/i) ||
        file.exportsList.some((name) => /^(type|interface|schema)/i.test(name)),
    },
    {
      id: 'lint',
      label: 'Lint and format',
      kind: 'tooling',
      match: (file) =>
        named(file, /(eslint|prettier|stylelint|biome|ruff|clippy|golangci|rubocop)/i),
    },
    {
      id: 'ci',
      label: 'CI checks',
      kind: 'infra',
      match: (file) => file.role === 'ci',
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'quality',
      'Quality',
      'Tests, types, lint, and CI. The files that say how the project checks itself.',
      files,
      'Atlas did not find tests, types, lint, or CI files.',
    );
  }
  return perspective(
    'quality',
    'Quality',
    'How the project checks itself: tests, types, lint, and CI.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** How an operator keeps the project alive. */
export function runbookPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'health',
      label: 'Health',
      kind: 'service',
      match: (file) => named(file, /(health|ready|liveness|ping|status)/i),
    },
    {
      id: 'observe',
      label: 'Logs and alerts',
      kind: 'tooling',
      match: (file) => named(file, /(log|metric|trace|alert|sentry|pager|oncall|runbook)/i),
    },
    {
      id: 'restart',
      label: 'Restart and deploy',
      kind: 'infra',
      match: (file) =>
        file.role === 'ci' || named(file, /(deploy|release|rollback|restart|compose|helm)/i),
    },
    {
      id: 'backup',
      label: 'Backup and restore',
      kind: 'data',
      match: (file) => named(file, /(backup|restore|snapshot|dump|replay)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'runbook',
      'Runbook',
      'Health, logs, deploy, and backup. The operator path through the project.',
      files,
      'Atlas did not find health, alert, deploy, or backup files.',
    );
  }
  return perspective(
    'runbook',
    'Runbook',
    'The files an operator uses to see health, ship a change, and recover.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Messages, topics, webhooks, and handlers. */
export function eventsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'emit',
      label: 'Emitters',
      kind: 'api',
      match: (file) => named(file, /(producer|publisher|emit|enqueue|dispatch|webhook)/i),
    },
    {
      id: 'topics',
      label: 'Topics and queues',
      kind: 'data',
      match: (file) => named(file, /(topic|queue|channel|stream|event[-_]?bus|broker)/i),
    },
    {
      id: 'handle',
      label: 'Handlers',
      kind: 'service',
      match: (file) => named(file, /(consumer|subscriber|handler|listener|worker|on[-_]?event)/i),
    },
    {
      id: 'schema',
      label: 'Event shapes',
      kind: 'api',
      match: (file) =>
        file.role === 'schema' && named(file, /(event|message|payload|envelope)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'events',
      'Events',
      'Messages, topics, webhooks, and the handlers that receive them.',
      files,
      'Atlas did not find emitters, topics, or event handlers.',
    );
  }
  return perspective(
    'events',
    'Events',
    'How work moves without a direct call: emitters, topics, and handlers.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Presentation, application, domain, data, and infrastructure layers. */
export function layeringPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'present',
      label: 'Presentation',
      kind: 'ui',
      match: (file) =>
        ['route', 'layout', 'template', 'section', 'block', 'ui', 'component', 'style'].includes(
          file.role,
        ),
    },
    {
      id: 'app',
      label: 'Application',
      kind: 'api',
      match: (file) =>
        file.role === 'api' ||
        file.role === 'script' ||
        named(file, /(controller|handler|usecase|command|query)/i),
    },
    {
      id: 'domain',
      label: 'Domain',
      kind: 'service',
      match: (file) =>
        file.role === 'lib' || named(file, /(domain|model|entity|service|core|policy)/i),
    },
    {
      id: 'data',
      label: 'Data',
      kind: 'data',
      match: (file) =>
        ['schema', 'data', 'content'].includes(file.role) ||
        named(file, /(repo|store|dao|migrat|schema)/i),
    },
    {
      id: 'infra',
      label: 'Infrastructure',
      kind: 'infra',
      match: (file) => file.role === 'ci' || file.role === 'config',
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'layering',
      'Layering',
      'Presentation, application, domain, data, and infrastructure.',
      files,
      'Atlas could not place files into layers.',
    );
  }
  return perspective(
    'layering',
    'Layering',
    'A universal stack: the edge people touch, the work in the middle, and the data and ship files underneath.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Drift between docs, tests, entries, and generated files. */
export function tensionPerspective(files: readonly AtlasFile[]): AtlasPerspective {
  const entries = files.filter(
    (file) => file.role === 'route' || file.role === 'api' || /^(main|app|server|index)\./i.test(file.name),
  );
  const tests = files.filter((file) => file.role === 'test');
  const testImports = new Set(tests.flatMap((file) => file.imports));
  const untested = entries.filter(
    (file) =>
      !testImports.has(file.path) &&
      !tests.some((test) => test.path.toLowerCase().includes(file.name.replace(/\.[^.]+$/, '').toLowerCase())),
  );
  const docs = files.filter((file) => file.role === 'doc');
  const generated = files.filter(
    (file) =>
      /(^|\/)(generated|__generated__)\//i.test(file.path) || /\.(generated|g|pb)\./i.test(file.path),
  );
  const unread = files.filter((file) => !file.hasContent && file.role !== 'asset');
  const nodes: AtlasPerspectiveNode[] = [];
  if (untested.length > 0) {
    nodes.push(
      node(
        'untested',
        'Entries without a test',
        'risk',
        untested.map((file) => file.path),
        'Live entries that no test imports or names.',
        untested.length,
      ),
    );
  }
  if (docs.length === 0) {
    nodes.push(
      node(
        'nodocs',
        'No docs',
        'other',
        files.slice(0, 6).map((file) => file.path),
        'The project has no documentation files Atlas can read.',
        1,
      ),
    );
  }
  if (generated.length > 0 && files.some((file) => file.role === 'lib' || file.role === 'api')) {
    nodes.push(
      node(
        'generated',
        'Generated beside source',
        'infra',
        generated.map((file) => file.path),
        'Generated files sit next to handwritten source. Drift is easy to miss.',
        generated.length,
      ),
    );
  }
  if (unread.length > 0) {
    nodes.push(
      node(
        'unread',
        'Unread files',
        'other',
        unread.slice(0, 16).map((file) => file.path),
        'Binary or oversized files Atlas could not read.',
        unread.length,
      ),
    );
  }
  if (tests.length === 0 && entries.length > 0) {
    nodes.push(
      node(
        'notests',
        'No tests',
        'risk',
        entries.map((file) => file.path),
        'The project has entries and no tests.',
        entries.length,
      ),
    );
  }
  if (nodes.length === 0) {
    return perspective(
      'tension',
      'Tension',
      'Docs, tests, and entries line up. Atlas did not find an obvious contradiction.',
      [
        node(
          'aligned',
          'Aligned',
          'tooling',
          (docs[0] ? [docs[0].path] : files.slice(0, 4).map((file) => file.path)),
          'No missing docs, untested entries, or unread files stood out.',
          1,
        ),
      ],
      [],
    );
  }
  return perspective(
    'tension',
    'Tension',
    'Places where the project’s claims, proof, and source do not line up.',
    nodes,
    [],
  );
}

/** Settings, environment, flags, and overrides. */
export function configPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'env',
      label: 'Environment',
      kind: 'infra',
      match: (file) => named(file, /(^|\/)(\.env|env\.|environment)/i),
    },
    {
      id: 'settings',
      label: 'Settings',
      kind: 'tooling',
      match: (file) =>
        file.role === 'config' || named(file, /(config|settings|options|defaults)/i),
    },
    {
      id: 'flags',
      label: 'Flags',
      kind: 'api',
      match: (file) => named(file, /(flag|feature[-_]?toggle|experiment|rollout)/i),
    },
    {
      id: 'cache',
      label: 'Cache',
      kind: 'data',
      match: (file) => named(file, /(cache|ttl|memo|redis|cdn)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'config',
      'Config',
      'Environment, settings, flags, and cache. What can change without a code edit.',
      files,
      'Atlas did not find settings, flags, or environment files.',
    );
  }
  return perspective(
    'config',
    'Config',
    'What operators and developers can change without rewriting the core.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Approvals, reviews, and other human steps. */
export function humanPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'approve',
      label: 'Approvals',
      kind: 'security',
      match: (file) => named(file, /(approv|review|sign[-_]?off|confirm|manual)/i),
    },
    {
      id: 'admin',
      label: 'Admin actions',
      kind: 'api',
      match: (file) => named(file, /(admin|moderat|override|impersonat|support)/i),
    },
    {
      id: 'notify',
      label: 'People notified',
      kind: 'tooling',
      match: (file) => named(file, /(notify|email|sms|inbox|digest|mention)/i),
    },
    {
      id: 'docs',
      label: 'Human instructions',
      kind: 'other',
      match: (file) => file.role === 'doc' && named(file, /(runbook|playbook|oncall|sop|checklist)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'human',
      'Human',
      'Approvals, admin actions, and other steps a person must take.',
      files,
      'Atlas did not find approval, admin, or runbook files.',
    );
  }
  return perspective(
    'human',
    'Human',
    'Where a person still has to approve, override, or follow a written step.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Versions, deprecations, and public stability. */
export function compatPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'version',
      label: 'Versions',
      kind: 'api',
      match: (file) =>
        named(file, /(changelog|history|releases?|version|semver)/i) ||
        /(^|\/)v[0-9]+\//i.test(file.path),
    },
    {
      id: 'deprecated',
      label: 'Deprecated',
      kind: 'risk',
      match: (file) =>
        named(file, /(deprecat|legacy|obsolete|sunset)/i) ||
        file.exportsList.some((name) => /deprecat|legacy/i.test(name)),
    },
    {
      id: 'migrate',
      label: 'Migration guides',
      kind: 'tooling',
      match: (file) => named(file, /(migrat|upgrade|breaking|compat)/i),
    },
    {
      id: 'public',
      label: 'Public surface',
      kind: 'service',
      match: (file) =>
        file.exportsList.length > 0 &&
        (file.dependents.length === 0 || /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path)),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'compat',
      'Compat',
      'Versions, deprecations, and the public surface other code depends on.',
      files,
      'Atlas did not find version, deprecation, or public-entry files.',
    );
  }
  return perspective(
    'compat',
    'Compat',
    'What must stay stable, what is going away, and how callers are meant to move.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function outcomeCopy(kind: AtlasProjectKind): { output: string; summary: string } {
  switch (kind) {
    case 'api':
    case 'proxy':
    case 'mcp':
      return {
        output: 'What callers receive',
        summary: 'How a call becomes a response, and the files that shape that result.',
      };
    case 'cli':
    case 'devtools':
    case 'linter':
      return {
        output: 'What the command returns',
        summary: 'How a command becomes output, a report, or an exit.',
      };
    case 'library':
    case 'sdk':
      return {
        output: 'What a caller gets back',
        summary: 'How a public call moves through the package and what it returns.',
      };
    case 'design-system':
      return {
        output: 'What a consumer uses',
        summary: 'How a component, token, or pattern moves from source to the thing a product uses.',
      };
    case 'website':
    case 'web-app':
    case 'static-site':
    case 'cms':
    case 'pwa':
    case 'dashboard':
      return {
        output: 'What a person sees',
        summary: 'How a visit becomes a page, a screen, or an action.',
      };
    case 'mobile':
    case 'desktop':
      return {
        output: 'What the app shows',
        summary: 'How input becomes a screen, a saved change, or a device action.',
      };
    case 'ml':
    case 'serving':
    case 'eval':
    case 'vision':
    case 'speech':
      return {
        output: 'Scores, labels, or artifacts',
        summary: 'How input becomes a score, a label, or a saved model artifact.',
      };
    case 'data':
    case 'etl':
    case 'analytics':
    case 'dataset':
    case 'rag':
      return {
        output: 'What the pipeline writes',
        summary: 'How source data becomes a table, an index, or a report.',
      };
    case 'infra':
    case 'gitops':
    case 'nix':
    case 'serverless':
      return {
        output: 'What gets created or changed',
        summary: 'How a plan becomes running infrastructure.',
      };
    case 'game':
    case 'xr':
    case 'graphics':
      return {
        output: 'What the player or viewer sees',
        summary: 'How input and assets become a frame or a session.',
      };
    case 'compiler':
    case 'wasm':
      return {
        output: 'What the build writes',
        summary: 'How source becomes a compiled or packaged artifact.',
      };
    case 'docs':
    case 'book':
    case 'course':
    case 'research':
      return {
        output: 'What a reader opens',
        summary: 'How source notes become the page a reader sees.',
      };
    default:
      return {
        output: 'What the project produces',
        summary: 'How work enters, what the project does with it, and what comes out.',
      };
  }
}

/** What the project produces, from the files that take work in to the files that write the result. */
export function outcomePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const copy = outcomeCopy(profile.kind);
  const { nodes, groupOf } = take(files, [
    {
      id: 'in',
      label: 'What comes in',
      kind: 'ui',
      match: (file) => isEntryFile(file, profile.kind),
    },
    {
      id: 'work',
      label: 'The work',
      kind: 'service',
      match: (file) =>
        file.role !== 'test' &&
        file.role !== 'doc' &&
        file.role !== 'config' &&
        file.role !== 'ci' &&
        (file.imports.length > 0 || file.dependents.length > 0 || file.role === 'lib'),
    },
    {
      id: 'out',
      label: copy.output,
      kind: 'api',
      match: (file) =>
        file.exportsList.length > 0 ||
        file.role === 'route' ||
        file.role === 'content' ||
        named(file, /(output|result|report|response|render|emit|publish|artifact)/i),
    },
    {
      id: 'kept',
      label: 'What is kept',
      kind: 'data',
      match: (file) =>
        ['schema', 'data'].includes(file.role) ||
        named(file, /(store|repo|db|cache|warehouse|index|ledger)/i),
    },
    {
      id: 'proof',
      label: 'How we know',
      kind: 'tooling',
      match: (file) => file.role === 'test' || named(file, /(metric|eval|assert|snapshot)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback('outcome', 'Outcome', copy.summary, files, 'Atlas could not trace an outcome.');
  }
  return perspective(
    'outcome',
    'Outcome',
    copy.summary,
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function interfacesCopy(kind: AtlasProjectKind): { summary: string } {
  if (kind === 'library' || kind === 'sdk' || kind === 'design-system') {
    return {
      summary: 'Public exports, examples, and the packages this library calls.',
    };
  }
  if (kind === 'api' || kind === 'mcp' || kind === 'proxy') {
    return {
      summary: 'HTTP, events, files, and the outside services this API depends on.',
    };
  }
  if (kind === 'cli' || kind === 'devtools') {
    return {
      summary: 'Commands, files, environment, and the outside tools this CLI calls.',
    };
  }
  return {
    summary: 'Every door in and out: people, callers, files, devices, events, and packages.',
  };
}

/** Every way the outside world talks to the project, and every way the project talks back. */
export function interfacesPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const copy = interfacesCopy(profile.kind);
  const { nodes, groupOf } = take(files, [
    {
      id: 'people',
      label: 'People',
      kind: 'ui',
      match: (file) =>
        ['route', 'layout', 'ui', 'component', 'template', 'section'].includes(file.role),
    },
    {
      id: 'callers',
      label: 'Callers',
      kind: 'api',
      match: (file) => file.role === 'api' || named(file, /(handler|controller|endpoint|rpc|grpc)/i),
    },
    {
      id: 'commands',
      label: 'Commands',
      kind: 'tooling',
      match: (file) =>
        /(^|\/)(cmd|bin|cli)\//.test(file.path) || /^(cli|main)\./i.test(file.name),
    },
    {
      id: 'packages',
      label: 'Other packages',
      kind: 'service',
      match: (file) =>
        file.exportsList.length > 0 &&
        (file.dependents.length === 0 || /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path)),
    },
    {
      id: 'files',
      label: 'Files and IO',
      kind: 'data',
      match: (file) => named(file, /(upload|download|import|export|csv|parser|reader|writer)/i),
    },
    {
      id: 'events',
      label: 'Events',
      kind: 'api',
      match: (file) => named(file, /(webhook|queue|topic|consumer|producer|event)/i),
    },
    {
      id: 'devices',
      label: 'Devices',
      kind: 'infra',
      match: (file) =>
        named(file, /(gpio|sensor|firmware|ble|usb|serial|camera|microphone)/i) ||
        file.ext === '.ino',
    },
    {
      id: 'outbound',
      label: 'Calls outward',
      kind: 'infra',
      match: (file) => file.externalImports.length > 0 && file.role !== 'test',
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'interfaces',
      'Interfaces',
      copy.summary,
      files,
      'Atlas did not find a clear door in or out.',
    );
  }
  return perspective(
    'interfaces',
    'Interfaces',
    copy.summary,
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** What the project takes for granted: environment, secrets, hosts, packages, and hardware. */
export function assumptionsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'env',
      label: 'Environment',
      kind: 'infra',
      match: (file) => named(file, /(^|\/)(\.env|env\.|environment|dotenv)/i),
    },
    {
      id: 'secrets',
      label: 'Secrets',
      kind: 'security',
      match: (file) => named(file, /(secret|credential|token|password|apikey|api[-_]?key)/i),
    },
    {
      id: 'packages',
      label: 'Outside packages',
      kind: 'service',
      match: (file) => file.externalImports.length > 0 && file.role !== 'test',
    },
    {
      id: 'hosts',
      label: 'Hosts and platforms',
      kind: 'infra',
      match: (file) =>
        file.role === 'ci' ||
        named(file, /(docker|compose|k8s|helm|terraform|vercel|netlify|fly\.toml|procfile)/i),
    },
    {
      id: 'flags',
      label: 'Flags and toggles',
      kind: 'api',
      match: (file) => named(file, /(flag|feature[-_]?toggle|experiment|rollout)/i),
    },
    {
      id: 'hardware',
      label: 'Hardware',
      kind: 'infra',
      match: (file) =>
        named(file, /(board|pinout|device[-_]?tree|firmware)/i) ||
        ['.ino', '.vhd', '.vhdl'].includes(file.ext),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'assumptions',
      'Assumptions',
      'What this project takes for granted before a line of feature code runs.',
      files,
      'Atlas did not find environment, secret, host, or package assumptions.',
    );
  }
  return perspective(
    'assumptions',
    'Assumptions',
    'Environment, secrets, hosts, packages, and hardware this project expects to be there.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Visible architectural choices: language, framework, store, UI, and how it ships. */
export function decisionsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'runtime',
      label: 'Language and runtime',
      kind: 'tooling',
      match: (file) =>
        /^(package\.json|pyproject\.toml|requirements\.txt|Cargo\.toml|go\.mod|composer\.json|pubspec\.yaml|Gemfile|mix\.exs|Package\.swift|pom\.xml|build\.gradle|build\.gradle\.kts)$/i.test(
          file.name,
        ) || /\.(csproj|fsproj)$/i.test(file.name),
    },
    {
      id: 'framework',
      label: 'Framework choices',
      kind: 'api',
      match: (file) =>
        named(
          file,
          /(next\.config|astro\.config|vite\.config|nuxt\.config|svelte\.config|angular\.json|settings\.py|manage\.py|artisan|wp-config|app\.module)/i,
        ),
    },
    {
      id: 'store',
      label: 'Where data lives',
      kind: 'data',
      match: (file) =>
        ['schema', 'data'].includes(file.role) ||
        named(file, /(prisma|schema\.sql|models?|migrat|orm)/i),
    },
    {
      id: 'ui',
      label: 'How it looks',
      kind: 'ui',
      match: (file) =>
        file.role === 'style' ||
        file.role === 'tokens' ||
        named(file, /(tailwind|theme|tokens|design)/i),
    },
    {
      id: 'ship',
      label: 'How it ships',
      kind: 'infra',
      match: (file) =>
        file.role === 'ci' ||
        named(file, /(dockerfile|compose|vercel|netlify|fly\.toml|chart|kustomize)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'decisions',
      'Decisions',
      `${profile.label} with no obvious manifest, store, or ship files.`,
      files,
      'Atlas could not see the choices that shape this project.',
    );
  }
  return perspective(
    'decisions',
    'Decisions',
    `${profile.summary} These files show the language, store, look, and ship choices behind that reading.`,
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}
