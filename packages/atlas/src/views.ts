import type {
  AtlasEdge,
  AtlasFile,
  AtlasPerspective,
  AtlasPerspectiveEdge,
  AtlasPerspectiveNode,
  AtlasProjectProfile,
} from './types.ts';
import { isEntryFile } from './lenses.ts';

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

/** A first reading: what this is, where to start, what a change hits, and what is missing. */
export function briefPerspective(
  files: readonly AtlasFile[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const entries = files.filter((file) => isEntryFile(file, profile.kind));
  const core = files
    .filter((file) => file.role !== 'test' && file.dependents.length > 0)
    .sort((a, b) => b.dependents.length - a.dependents.length)
    .slice(0, 8);
  const outside = files.filter((file) => file.externalImports.length > 0 && file.role !== 'test');
  const missing: string[] = [];
  if (!files.some((file) => file.role === 'test')) missing.push('tests');
  if (!files.some((file) => file.role === 'doc' || file.name.toLowerCase() === 'readme.md')) {
    missing.push('docs');
  }
  if (!files.some((file) => file.role === 'ci' || file.role === 'config')) missing.push('build');

  const anchors = files.filter(
    (file) =>
      file.role === 'config' ||
      file.role === 'doc' ||
      file.name.toLowerCase() === 'readme.md' ||
      file.dependents.length >= 4,
  );
  const nodes: AtlasPerspectiveNode[] = [
    node(
      'reading',
      profile.label,
      'api',
      (anchors.length > 0 ? anchors : files).slice(0, 16).map((file) => file.path),
      profile.summary,
      Math.max(anchors.length, 1),
    ),
  ];
  if (entries.length > 0) {
    nodes.push(
      node(
        'enter',
        'Where work enters',
        'ui',
        entries.slice(0, 16).map((file) => file.path),
        `${entries.length} entry file${entries.length === 1 ? '' : 's'}`,
        entries.length,
      ),
    );
  }
  if (core.length > 0) {
    nodes.push(
      node(
        'careful',
        'Change carefully',
        'risk',
        core.map((file) => file.path),
        'The files the most other files import.',
        core.reduce((sum, file) => sum + file.dependents.length, 0),
      ),
    );
  }
  if (outside.length > 0) {
    nodes.push(
      node(
        'depends',
        'Depends on the outside',
        'infra',
        outside.slice(0, 20).map((file) => file.path),
        `${outside.length} file${outside.length === 1 ? '' : 's'} import a package outside this repo`,
        outside.length,
      ),
    );
  }
  if (missing.length > 0) {
    nodes.push(
      node(
        'missing',
        `Missing ${missing.join(', ')}`,
        'risk',
        [],
        `This project has no clear ${missing.join(', ')}.`,
        1,
      ),
    );
  }
  const confidence = profile.confidence ? ` Confidence: ${profile.confidence}.` : '';
  const signals =
    profile.signals.length > 0 ? ` Signals: ${profile.signals.slice(0, 3).join(', ')}.` : '';
  return perspective(
    'brief',
    'Brief',
    `${profile.summary}${confidence}${signals} Open Plan next for what to read, change, and prove.`,
    nodes,
    [],
  );
}

export function runtimePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const taken = take(files, [
    {
      id: 'boot',
      label: profile.kind === 'embedded' || profile.kind === 'kernel' ? 'Boot' : 'Startup',
      kind: 'ui',
      match: (file) => named(file, /(^|\/)(boot|startup|bootstrap|init|setup|main|app)\b/i),
    },
    {
      id: 'live',
      label:
        profile.kind === 'game' || profile.kind === 'simulation'
          ? 'The live loop'
          : profile.kind === 'api' || profile.kind === 'serverless'
            ? 'While a request runs'
            : profile.kind === 'agent'
              ? 'While a turn runs'
              : profile.kind === 'realtime'
                ? 'While clients are connected'
                : 'While it is running',
      kind: 'service',
      match: (file) =>
        ['route', 'api', 'component', 'ui'].includes(file.role) ||
        named(file, /(^|\/)(loop|tick|update|handler|request|serve)\b/i),
    },
    {
      id: 'background',
      label: 'Background work',
      kind: 'infra',
      match: (file) =>
        named(file, /(^|\/)(jobs|workers|tasks|cron|consumers|queues|scheduler)\b/i) ||
        named(file, /(job|worker|cron|consumer)/i),
    },
    {
      id: 'stop',
      label: 'Shutdown and cleanup',
      kind: 'tooling',
      match: (file) => named(file, /(shutdown|teardown|cleanup|dispose|close|exit)/i),
    },
  ]);
  const nodes = [...taken.nodes];
  const groupOf = taken.groupOf;
  if (nodes.length === 0) {
    const live = files.filter(
      (file) => file.role !== 'doc' && file.role !== 'test' && file.role !== 'asset',
    );
    if (live.length > 0) {
      for (const file of live) groupOf.set(file.path, 'live');
      nodes.push(
        node(
          'live',
          'While it is running',
          'service',
          live.slice(0, 24).map((file) => file.path),
          `${live.length} file${live.length === 1 ? '' : 's'} that run as the project`,
          live.length,
        ),
      );
    }
  }
  return perspective(
    'runtime',
    'Runtime',
    'When code runs: startup, the live path, background work, and cleanup.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} in this part of the runtime`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function statePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'memory',
      label: 'In memory',
      kind: 'service',
      match: (file) =>
        named(file, /(^|\/)(store|stores|state|session|cache|memory|context|redux|zustand)\b/i),
    },
    {
      id: 'durable',
      label: 'Saved for later',
      kind: 'data',
      match: (file) =>
        file.role === 'schema' ||
        file.role === 'data' ||
        named(file, /(^|\/)(migrations|models|repositories|prisma|db|database)\b/i) ||
        ['.sql', '.prisma'].includes(file.ext),
    },
    {
      id: 'files',
      label: 'Files on disk',
      kind: 'other',
      match: (file) =>
        named(file, /(^|\/)(storage|uploads|fixtures|checkpoints|weights|embeddings|indexes)\b/i),
    },
    {
      id: 'remote',
      label: 'Remote state',
      kind: 'infra',
      match: (file) => file.ext === '.tf' || named(file, /(tfstate|remote[-_]?state|backend\.tf)/i),
    },
  ]);
  return perspective(
    'state',
    'State',
    'Where this project keeps memory: process state, saved data, files, and remote state.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} that hold or describe state`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function controlPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'config',
      label: 'Config',
      kind: 'tooling',
      match: (file) => file.role === 'config' || named(file, /(^|\/)(config|settings)\b/i),
    },
    {
      id: 'env',
      label: 'Environment',
      kind: 'infra',
      match: (file) =>
        named(file, /(^|\/)\.env(\.|$)|(^|\/)(env|environment)\b/i) ||
        file.externalImports.some((name) => /dotenv|envalid/i.test(name)),
    },
    {
      id: 'flags',
      label: 'Flags and switches',
      kind: 'api',
      match: (file) => named(file, /(flag|feature|toggle|switch)/i),
    },
    {
      id: 'auth',
      label: 'Auth and permission',
      kind: 'risk',
      match: (file) => named(file, /(auth|permission|policy|rbac|guard|acl|session)/i),
    },
  ]);
  return perspective(
    'control',
    'Control',
    'What changes behavior without a rewrite: config, environment, flags, and permission.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} that steer behavior`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function failurePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'errors',
      label: 'Error paths',
      kind: 'risk',
      match: (file) => named(file, /(error|exception|panic|fault|fail)/i),
    },
    {
      id: 'retry',
      label: 'Retry and recovery',
      kind: 'service',
      match: (file) => named(file, /(retry|recover|fallback|backoff|circuit)/i),
    },
    {
      id: 'guards',
      label: 'Guards',
      kind: 'api',
      match: (file) => named(file, /(guard|validate|sanitize|assert)/i),
    },
  ]);
  return perspective(
    'failure',
    'Failure',
    'Where the project handles errors, retries, and the checks that stop bad input.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} on a failure path`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function localPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'run',
      label: 'Run it here',
      kind: 'ui',
      match: (file) =>
        file.role === 'script' ||
        named(file, /(^|\/)(Makefile|justfile|Procfile|docker-compose|compose\.ya?ml)$/i) ||
        named(file, /(^|\/)(scripts|bin)\//i),
    },
    {
      id: 'dev',
      label: 'Dev environment',
      kind: 'tooling',
      match: (file) =>
        named(
          file,
          /(^|\/)(\.devcontainer|devcontainer\.json|\.tool-versions|\.nvmrc|flake\.nix)$/i,
        ),
    },
    {
      id: 'check',
      label: 'Check it locally',
      kind: 'service',
      match: (file) => file.role === 'test',
    },
  ]);
  return perspective(
    'local',
    'Local',
    'How a developer runs, checks, and prepares this project on their own machine.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} used to work on this locally`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

const STOP = new Set([
  'src',
  'lib',
  'index',
  'main',
  'utils',
  'util',
  'helpers',
  'helper',
  'common',
  'shared',
  'components',
  'component',
  'pages',
  'page',
  'app',
  'apps',
  'test',
  'tests',
  'spec',
  'dist',
  'build',
  'node',
  'modules',
  'types',
  'type',
  'hooks',
  'hook',
  'styles',
  'style',
  'assets',
  'public',
  'internal',
  'pkg',
  'cmd',
  'api',
  'ui',
  'js',
  'ts',
  'py',
]);

function tokensOf(file: AtlasFile): string[] {
  const raw = [...file.path.split(/[/_.-]+/), ...file.exportsList];
  const tokens: string[] = [];
  for (const part of raw) {
    const pieces = part
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .split(/[^A-Za-z0-9]+/)
      .map((piece) => piece.toLowerCase())
      .filter((piece) => piece.length >= 4 && !STOP.has(piece) && !/^\d+$/.test(piece));
    tokens.push(...pieces);
  }
  return tokens;
}

export function wordsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const counts = new Map<string, number>();
  const fileTokens = new Map<string, string[]>();
  for (const file of files) {
    if (file.role === 'test' || file.role === 'asset') continue;
    const tokens = [...new Set(tokensOf(file))];
    fileTokens.set(file.path, tokens);
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const top = [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10);
  const nodes: AtlasPerspectiveNode[] = [];
  const groupOf = new Map<string, string>();
  for (const [token] of top) {
    const matched = files.filter(
      (file) => !groupOf.has(file.path) && (fileTokens.get(file.path) ?? []).includes(token),
    );
    if (matched.length === 0) continue;
    for (const file of matched) groupOf.set(file.path, token);
    nodes.push(
      node(
        token,
        token,
        'service',
        matched.map((file) => file.path),
        `${matched.length} file${matched.length === 1 ? '' : 's'} use the word “${token}”`,
        matched.length,
      ),
    );
  }
  return perspective(
    'words',
    'Words',
    'The project’s own vocabulary: the names that show up across folders and exports.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function topLevel(path: string): string {
  const part = path.split('/')[0];
  return part && path.includes('/') ? part : 'root';
}

export function seamsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  cycles: readonly string[][],
): AtlasPerspective {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const cycleFiles = [...new Set(cycles.flat())].filter((path) => byPath.has(path));
  const leaks = files.filter((file) => {
    if (!['route', 'component', 'ui', 'layout'].includes(file.role)) return false;
    return file.imports.some((path) => {
      const target = byPath.get(path);
      return target?.role === 'schema' || target?.role === 'data';
    });
  });
  const crossings = files.filter((file) =>
    file.imports.some((path) => byPath.has(path) && topLevel(path) !== topLevel(file.path)),
  );
  const glue = files.filter(
    (file) => file.role !== 'test' && file.dependents.length >= 3 && file.imports.length >= 3,
  );
  const nodes: AtlasPerspectiveNode[] = [];
  if (cycleFiles.length > 0) {
    nodes.push(
      node(
        'cycles',
        'Import cycles',
        'risk',
        cycleFiles,
        'Files that import each other in a loop.',
        cycleFiles.length,
      ),
    );
  }
  if (leaks.length > 0) {
    nodes.push(
      node(
        'leaks',
        'UI reaching data',
        'risk',
        leaks.map((file) => file.path),
        'Screens or pages that import schemas or data files directly.',
        leaks.length,
      ),
    );
  }
  if (crossings.length > 0) {
    nodes.push(
      node(
        'crossings',
        'Cross-folder imports',
        'api',
        crossings.slice(0, 24).map((file) => file.path),
        `${crossings.length} file${crossings.length === 1 ? '' : 's'} import across a top-level folder`,
        crossings.length,
      ),
    );
  }
  if (glue.length > 0) {
    nodes.push(
      node(
        'glue',
        'Glue files',
        'service',
        glue.slice(0, 16).map((file) => file.path),
        'Files that both import many files and are imported by many files.',
        glue.length,
      ),
    );
  }
  if (nodes.length === 0) {
    const boundary = files.filter((file) => file.imports.length > 0).slice(0, 8);
    nodes.push(
      node(
        'clean',
        'No leak stood out',
        'service',
        boundary.map((file) => file.path),
        'Atlas did not find a cycle, a UI-to-data shortcut, or a glue file.',
        1,
      ),
    );
  }
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  return perspective(
    'seams',
    'Seams',
    'Where the architecture leaks: cycles, shortcuts, cross-folder imports, and glue files.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}
