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

function named(file: AtlasFile, pattern: RegExp): boolean {
  return pattern.test(file.path) || pattern.test(file.name);
}

function importsNamed(file: AtlasFile, pattern: RegExp): boolean {
  return (
    file.imports.some((path) => pattern.test(path)) ||
    file.externalImports.some((name) => pattern.test(name))
  );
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

function fallback(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  files: readonly AtlasFile[],
  detail: string,
): AtlasPerspective {
  const sample = files
    .filter((file) => file.role !== 'asset')
    .slice(0, 8)
    .map((file) => file.path);
  return perspective(
    id,
    label,
    summary,
    sample.length > 0
      ? [node('open', 'Open questions', 'other', sample, detail, sample.length)]
      : [],
    [],
  );
}

function finish(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  taken: { nodes: AtlasPerspectiveNode[]; groupOf: Map<string, string> },
  empty: string,
): AtlasPerspective {
  if (taken.nodes.length === 0) return fallback(id, label, summary, files, empty);
  return perspective(
    id,
    label,
    summary,
    taken.nodes,
    groupEdges(edges, (path) => taken.groupOf.get(path)),
  );
}

function topologyCopy(kind: AtlasProjectKind): string {
  if (kind === 'microservices' || kind === 'api' || kind === 'queue') {
    return 'How processes, services, workers, and stores run together.';
  }
  if (kind === 'infra' || kind === 'helm' || kind === 'ansible' || kind === 'gitops') {
    return 'How hosts, charts, playbooks, and pipelines become a running system.';
  }
  if (
    kind === 'mobile' ||
    kind === 'desktop' ||
    kind === 'unity' ||
    kind === 'godot' ||
    kind === 'unreal'
  ) {
    return 'How the app, native shell, background work, and device services run together.';
  }
  if (kind === 'gpu' || kind === 'hpc') {
    return 'How host code, device work, ranks, and the scheduler share a run.';
  }
  return 'How this project runs as processes, services, workers, browsers, and devices.';
}

/** The living shape of the project: processes, services, workers, and the places they run. */
export function topologyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  return finish(
    'topology',
    'Topology',
    topologyCopy(profile.kind),
    files,
    edges,
    take(files, [
      {
        id: 'edge',
        label: 'Browsers and clients',
        kind: 'ui',
        match: (file) =>
          ['route', 'layout', 'ui', 'component'].includes(file.role) ||
          named(file, /(client|frontend|web|app)\//i),
      },
      {
        id: 'services',
        label: 'Services',
        kind: 'api',
        match: (file) =>
          file.role === 'api' ||
          named(file, /(^|\/)(services?|servers?|api|backend)\//i) ||
          /^(server|app|main)\./i.test(file.name),
      },
      {
        id: 'workers',
        label: 'Workers and jobs',
        kind: 'service',
        match: (file) => named(file, /(worker|job|queue|consumer|cron|scheduler|task)/i),
      },
      {
        id: 'stores',
        label: 'Stores',
        kind: 'data',
        match: (file) =>
          ['schema', 'data'].includes(file.role) || named(file, /(db|store|repo|cache|warehouse)/i),
      },
      {
        id: 'hosts',
        label: 'Hosts and processes',
        kind: 'infra',
        match: (file) =>
          file.role === 'ci' ||
          named(file, /(docker|compose|k8s|helm|procfile|systemd|terraform|chart)/i),
      },
      {
        id: 'devices',
        label: 'Devices',
        kind: 'infra',
        match: (file) =>
          named(file, /(firmware|device|sensor|gpio|ble|usb|serial)/i) || file.ext === '.ino',
      },
    ]),
    'Atlas could not see a running shape yet.',
  );
}

/** Rules the project tries to keep: types, schemas, validation, and transactions. */
export function invariantsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const rule = /(validat|schema|constraint|invariant|assert|guard|zod|joi|yup|pydantic|serde)/i;
  return finish(
    'invariants',
    'Invariants',
    'What must stay true: types, schemas, validation, transactions, and the checks that enforce them.',
    files,
    edges,
    take(files, [
      {
        id: 'types',
        label: 'Types and schemas',
        kind: 'data',
        match: (file) =>
          file.role === 'schema' ||
          named(file, /(schema|types?|models?|dto|contract)/i) ||
          ['.sql', '.prisma', '.graphql', '.proto'].includes(file.ext),
      },
      {
        id: 'checks',
        label: 'Validation',
        kind: 'security',
        match: (file) => named(file, rule) || importsNamed(file, rule),
      },
      {
        id: 'money',
        label: 'Transactions',
        kind: 'api',
        match: (file) => named(file, /(transaction|atomic|commit|rollback|ledger|lock)/i),
      },
      {
        id: 'proof',
        label: 'Checks that lock it',
        kind: 'tooling',
        match: (file) => file.role === 'test' && (named(file, rule) || importsNamed(file, rule)),
      },
    ]),
    'Atlas did not find types, schemas, or validation that keep a rule.',
  );
}

/** Where time and memory go: caches, indexes, batches, hot loops, and device work. */
export function performancePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const hot = /(cache|index|batch|memo|lazy|prefetch|worker|gpu|simd|benchmark|profil|ttl|cdn)/i;
  const summary =
    profile.kind === 'gpu' || profile.kind === 'hpc' || profile.capabilities?.includes('gpu')
      ? 'Host launches, device kernels, batches, and the buffers they share.'
      : 'Where time and memory go: caches, indexes, batches, hot loops, and lazy work.';
  return finish(
    'performance',
    'Performance',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'cache',
        label: 'Caches',
        kind: 'data',
        match: (file) =>
          named(file, /(cache|ttl|memo|cdn|redis)/i) || importsNamed(file, /redis|cache/i),
      },
      {
        id: 'index',
        label: 'Indexes and queries',
        kind: 'data',
        match: (file) => named(file, /(index|query|search|sql|orm)/i),
      },
      {
        id: 'batch',
        label: 'Batches and workers',
        kind: 'service',
        match: (file) => named(file, /(batch|bulk|worker|pool|queue|stream)/i),
      },
      {
        id: 'hot',
        label: 'Hot loops',
        kind: 'api',
        match: (file) => named(file, hot) || file.dependents.length >= 4,
      },
      {
        id: 'device',
        label: 'Device work',
        kind: 'infra',
        match: (file) =>
          ['.cu', '.cuh', '.cl', '.shader', '.hlsl'].includes(file.ext) ||
          named(file, /(cuda|kernel|shader|webgpu)/i),
      },
      {
        id: 'measure',
        label: 'Measurement',
        kind: 'tooling',
        match: (file) => named(file, /(bench|profil|perf|trace|metric)/i),
      },
    ]),
    'Atlas did not find caches, indexes, or other performance files.',
  );
}

/** How the project changes over versions: migrations, flags, deprecations, and compatibility. */
export function evolutionPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'evolution',
    'Evolution',
    'How this project changes over versions: migrations, flags, deprecations, and compatibility windows.',
    files,
    edges,
    take(files, [
      {
        id: 'migrate',
        label: 'Migrations',
        kind: 'data',
        match: (file) => named(file, /(migrat|alembic|flyway|liquibase|schema\.sql)/i),
      },
      {
        id: 'flags',
        label: 'Flags and rollouts',
        kind: 'api',
        match: (file) => named(file, /(flag|feature[-_]?toggle|experiment|rollout|canary)/i),
      },
      {
        id: 'compat',
        label: 'Compatibility',
        kind: 'tooling',
        match: (file) => named(file, /(deprecat|compat|legacy|shim|polyfill|version)/i),
      },
      {
        id: 'notes',
        label: 'Change notes',
        kind: 'other',
        match: (file) => named(file, /(changelog|history|release|upgrade|breaking)/i),
      },
      {
        id: 'public',
        label: 'Public surface',
        kind: 'api',
        match: (file) => file.exportsList.length > 0 && file.dependents.length === 0,
      },
    ]),
    'Atlas did not find migrations, flags, or version notes.',
  );
}

/** How a developer works on the project day to day. */
export function workshopPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'workshop',
    'Workshop',
    'How a developer works here: scripts, generators, formatters, editor config, and local services.',
    files,
    edges,
    take(files, [
      {
        id: 'scripts',
        label: 'Scripts',
        kind: 'tooling',
        match: (file) =>
          file.role === 'script' ||
          /^(makefile|justfile|taskfile|package\.json|pyproject\.toml|cargo\.toml)$/i.test(
            file.name,
          ),
      },
      {
        id: 'generate',
        label: 'Generators',
        kind: 'tooling',
        match: (file) => named(file, /(generat|codegen|scaffold|plop|hygen|openapi)/i),
      },
      {
        id: 'format',
        label: 'Format and lint',
        kind: 'tooling',
        match: (file) => named(file, /(eslint|prettier|ruff|biome|clippy|rustfmt|editorconfig)/i),
      },
      {
        id: 'editor',
        label: 'Editor setup',
        kind: 'other',
        match: (file) => named(file, /(^|\/)(\.vscode|\.idea|devcontainer)/i),
      },
      {
        id: 'local',
        label: 'Local services',
        kind: 'infra',
        match: (file) =>
          named(file, /(docker-compose|compose\.ya?ml|tiltfile|procfile|\.env\.example)/i),
      },
      {
        id: 'guide',
        label: 'Contributor notes',
        kind: 'other',
        match: (file) => named(file, /(contribut|develop|setup|onboard|readme)/i),
      },
    ]),
    'Atlas did not find scripts, editor setup, or contributor notes.',
  );
}

/** Languages, regions, timezones, and currency the project has to speak. */
export function localePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'locale',
    'Locale',
    'Languages, regions, timezones, currency, and the files that keep copy and formats in step.',
    files,
    edges,
    take(files, [
      {
        id: 'copy',
        label: 'Translations',
        kind: 'content',
        match: (file) =>
          named(file, /(^|\/)(locales?|i18n|lang|translations?|messages)\//i) ||
          ['.po', '.pot', '.xliff'].includes(file.ext),
      },
      {
        id: 'load',
        label: 'Locale loading',
        kind: 'ui',
        match: (file) => named(file, /(i18n|intl|locale|l10n|translat)/i),
      },
      {
        id: 'time',
        label: 'Time and calendars',
        kind: 'data',
        match: (file) => named(file, /(timezone|tz|calendar|datetime|chrono)/i),
      },
      {
        id: 'money',
        label: 'Currency and units',
        kind: 'api',
        match: (file) => named(file, /(currency|money|locale[-_]?format|units?)/i),
      },
      {
        id: 'dir',
        label: 'Direction and layout',
        kind: 'ui',
        match: (file) => named(file, /(rtl|ltr|bidi|direction)/i),
      },
    ]),
    'Atlas did not find translations, timezones, or locale files.',
  );
}

/** Isolation between customers, orgs, workspaces, and accounts. */
export function tenancyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'tenancy',
    'Tenancy',
    'How customers, orgs, workspaces, and accounts stay apart.',
    files,
    edges,
    take(files, [
      {
        id: 'tenant',
        label: 'Tenants and orgs',
        kind: 'security',
        match: (file) => named(file, /(tenant|org|workspace|account|team|company)/i),
      },
      {
        id: 'scope',
        label: 'Scoped queries',
        kind: 'data',
        match: (file) => named(file, /(rls|row[-_]?level|scope|isolat|partition)/i),
      },
      {
        id: 'auth',
        label: 'Who belongs where',
        kind: 'api',
        match: (file) => named(file, /(membership|invite|role|permission|rbac)/i),
      },
      {
        id: 'data',
        label: 'Shared versus private data',
        kind: 'data',
        match: (file) =>
          ['schema', 'data'].includes(file.role) && named(file, /(tenant|org|account|user)/i),
      },
    ]),
    'Atlas did not find tenant, org, or workspace isolation.',
  );
}

/** Licenses, notices, audit logs, retention, and regulated records. */
export function compliancePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'compliance',
    'Compliance',
    'Licenses, notices, audit logs, retention, and the records a reviewer would ask for.',
    files,
    edges,
    take(files, [
      {
        id: 'license',
        label: 'Licenses and notices',
        kind: 'other',
        match: (file) => named(file, /^(license|licence|notice|copying|copyright)/i),
      },
      {
        id: 'audit',
        label: 'Audit logs',
        kind: 'security',
        match: (file) => named(file, /(audit|trail|access[-_]?log|activity)/i),
      },
      {
        id: 'retain',
        label: 'Retention and deletion',
        kind: 'data',
        match: (file) => named(file, /(retention|ttl|purge|delete|gdpr|dsr|forget)/i),
      },
      {
        id: 'policy',
        label: 'Policy and consent',
        kind: 'security',
        match: (file) => named(file, /(privacy|consent|hipaa|soc2|pci|policy|terms)/i),
      },
      {
        id: 'proof',
        label: 'Evidence',
        kind: 'tooling',
        match: (file) => named(file, /(compliance|attest|report|evidence)/i),
      },
    ]),
    'Atlas did not find licenses, audit logs, or retention files.',
  );
}

function feedbackCopy(kind: AtlasProjectKind): string {
  if (kind === 'cli' || kind === 'linter' || kind === 'devtools') {
    return 'What a person sees on the terminal: usage, errors, progress, and the result.';
  }
  if (kind === 'api' || kind === 'mcp' || kind === 'proxy') {
    return 'What a caller gets back: success, validation errors, retries, and empty results.';
  }
  if (kind === 'library' || kind === 'sdk' || kind === 'design-system') {
    return 'What a consumer sees: examples, errors, empty states, and the public result.';
  }
  return 'What a person sees when the project waits, fails, or succeeds.';
}

/** The human-facing result of waiting, failing, and succeeding. */
export function feedbackPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  return finish(
    'feedback',
    'Feedback',
    feedbackCopy(profile.kind),
    files,
    edges,
    take(files, [
      {
        id: 'wait',
        label: 'Waiting',
        kind: 'ui',
        match: (file) => named(file, /(loading|skeleton|spinner|progress|pending|busy)/i),
      },
      {
        id: 'empty',
        label: 'Empty states',
        kind: 'ui',
        match: (file) => named(file, /(empty|placeholder|blank|zero[-_]?state|onboard)/i),
      },
      {
        id: 'fail',
        label: 'Errors people see',
        kind: 'security',
        match: (file) => named(file, /(error|fail|toast|alert|banner|fallback|retry)/i),
      },
      {
        id: 'ok',
        label: 'Success',
        kind: 'api',
        match: (file) => named(file, /(success|confirm|receipt|done|complete|thanks)/i),
      },
      {
        id: 'copy',
        label: 'Messages',
        kind: 'content',
        match: (file) =>
          file.role === 'content' || named(file, /(copy|messages?|strings|i18n|locale)/i),
      },
    ]),
    'Atlas did not find loading, empty, error, or success states.',
  );
}
