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

function importsAny(file: AtlasFile, pattern: RegExp): boolean {
  return file.externalImports.some((name) => pattern.test(name));
}

/** Who or what reaches this project: people, services, devices, jobs, and packages. */
export function actorsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'people',
      label:
        profile.kind === 'cli'
          ? 'People at a terminal'
          : profile.kind === 'game'
            ? 'Players'
            : 'People',
      kind: 'ui',
      match: (file) =>
        file.role === 'route' ||
        file.role === 'ui' ||
        file.role === 'component' ||
        file.role === 'layout' ||
        (file.role === 'script' && /(^|\/)(cmd|bin|cli)\//.test(file.path)),
    },
    {
      id: 'services',
      label: 'Other services',
      kind: 'api',
      match: (file) =>
        file.role === 'api' || named(file, /(webhook|callback|rpc|grpc|graphql|handler)/i),
    },
    {
      id: 'devices',
      label: 'Devices and loops',
      kind: 'infra',
      match: (file) =>
        named(file, /(device|pin|gpio|sensor|firmware|scene|loop|boot)/i) ||
        ['.ino', '.v', '.sv', '.gd'].includes(file.ext),
    },
    {
      id: 'jobs',
      label: 'Jobs and events',
      kind: 'service',
      match: (file) =>
        named(file, /(job|worker|cron|queue|consumer|schedule|workflow|reconcil)/i) ||
        file.role === 'ci',
    },
    {
      id: 'packages',
      label: 'Other packages',
      kind: 'data',
      match: (file) =>
        isEntryFile(file, profile.kind) &&
        (profile.kind === 'library' ||
          profile.kind === 'sdk' ||
          profile.kind === 'design-system' ||
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path)),
    },
  ]);
  if (nodes.length === 0) {
    const entries = files.filter((file) => isEntryFile(file, profile.kind)).slice(0, 16);
    nodes.push(
      node(
        'reach',
        'How this project is reached',
        'ui',
        entries.map((file) => file.path),
        entries.length > 0
          ? `${entries.length} entry file${entries.length === 1 ? '' : 's'}`
          : 'No clear caller stood out. Open Surface or Start.',
        Math.max(entries.length, 1),
      ),
    );
  }
  return perspective(
    'actors',
    'Actors',
    `Who or what reaches this ${profile.label.toLowerCase()}: people, services, devices, jobs, and other packages.`,
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} on this side of the project`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Local, CI, preview, and production files. */
export function environmentsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'local',
      label: 'Local',
      kind: 'tooling',
      match: (file) =>
        named(
          file,
          /(^|\/)(\.env\.example|docker-compose|compose\.ya?ml|Makefile|justfile|devcontainer)/i,
        ) || named(file, /(^|\/)(scripts|tools)\/.+(dev|local|setup)/i),
    },
    {
      id: 'ci',
      label: 'CI',
      kind: 'infra',
      match: (file) => file.role === 'ci' || named(file, /(^|\/)\.github\/workflows\//),
    },
    {
      id: 'preview',
      label: 'Preview',
      kind: 'api',
      match: (file) => named(file, /(vercel|netlify|preview|staging|review[-_]?app)/i),
    },
    {
      id: 'production',
      label: 'Production',
      kind: 'risk',
      match: (file) =>
        named(
          file,
          /(Dockerfile|fly\.toml|render\.ya?ml|railway|Procfile|k8s|kubernetes|helm|prod|production)/i,
        ) || file.ext === '.tf',
    },
    {
      id: 'config',
      label: 'Shared config',
      kind: 'data',
      match: (file) => file.role === 'config' && !named(file, /(test|spec|story)/i),
    },
  ]);
  if (nodes.length === 0) {
    nodes.push(
      node(
        'one',
        'One environment visible',
        'tooling',
        files
          .filter((file) => file.role === 'config' || file.role === 'script')
          .slice(0, 12)
          .map((file) => file.path),
        'Atlas did not find separate local, CI, preview, or production files.',
        1,
      ),
    );
  }
  return perspective(
    'environments',
    'Environments',
    'Where this project runs: local, CI, preview, production, and the config they share.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} for this environment`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

const DEPENDENCY_GROUPS: Array<{
  id: string;
  label: string;
  kind: string;
  match: RegExp;
}> = [
  {
    id: 'ui',
    label: 'Interface packages',
    kind: 'ui',
    match: /^(react|vue|svelte|solid-js|preact|astro|next|nuxt|@angular|flutter)/i,
  },
  {
    id: 'data',
    label: 'Data packages',
    kind: 'data',
    match: /^(pg|postgres|mysql|mongodb|redis|prisma|@prisma|drizzle|sqlalchemy|mongoose)/i,
  },
  {
    id: 'network',
    label: 'Network packages',
    kind: 'api',
    match: /^(axios|got|node-fetch|undici|requests|httpx|aiohttp|grpc|ws|socket\.io)/i,
  },
  {
    id: 'auth',
    label: 'Auth packages',
    kind: 'risk',
    match: /auth|passport|jose|jsonwebtoken|bcrypt|oauth/i,
  },
  {
    id: 'cloud',
    label: 'Cloud packages',
    kind: 'infra',
    match: /^(aws-sdk|@aws-sdk|@google-cloud|googleapis|azure|@vercel|cloudflare)/i,
  },
  {
    id: 'ai',
    label: 'Model packages',
    kind: 'api',
    match: /openai|anthropic|langchain|@ai-sdk|cohere|ollama|transformers|torch|tensorflow/i,
  },
  {
    id: 'test',
    label: 'Test packages',
    kind: 'tooling',
    match: /^(vitest|jest|playwright|pytest|mocha|cypress|@testing-library)/i,
  },
];

/** External packages this project leans on, grouped by the job they do. */
export function dependenciesPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const users = new Map<string, Set<string>>();
  for (const file of files) {
    for (const name of file.externalImports) {
      const group =
        DEPENDENCY_GROUPS.find((item) => item.match.test(name)) ??
        ({ id: 'other', label: 'Other packages', kind: 'other' } as const);
      const set = users.get(group.id) ?? new Set<string>();
      set.add(file.path);
      users.set(group.id, set);
    }
  }
  const nodes: AtlasPerspectiveNode[] = [];
  const groupOf = new Map<string, string>();
  const order = [
    ...DEPENDENCY_GROUPS,
    { id: 'other', label: 'Other packages', kind: 'other', match: /.^/ },
  ];
  for (const group of order) {
    const paths = [...(users.get(group.id) ?? [])];
    if (paths.length === 0) continue;
    for (const path of paths) {
      if (!groupOf.has(path)) groupOf.set(path, group.id);
    }
    const packages = new Set(
      files
        .filter((file) => paths.includes(file.path))
        .flatMap((file) => file.externalImports)
        .filter((name) =>
          group.id === 'other'
            ? !DEPENDENCY_GROUPS.some((item) => item.match.test(name))
            : group.match.test(name),
        ),
    );
    nodes.push(
      node(
        group.id,
        group.label,
        group.kind,
        paths.slice(0, 24),
        `${packages.size} package${packages.size === 1 ? '' : 's'} used by ${paths.length} file${paths.length === 1 ? '' : 's'}`,
        paths.length,
      ),
    );
  }
  if (nodes.length === 0) {
    nodes.push(
      node(
        'none',
        'No outside packages stood out',
        'tooling',
        files.slice(0, 8).map((file) => file.path),
        'Atlas did not see imports from packages outside this project.',
        1,
      ),
    );
  }
  return perspective(
    'dependencies',
    'Dependencies',
    'The outside packages this project leans on, grouped by the job they do.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** What the files cannot tell a planner. */
export function questionsPerspective(
  files: readonly AtlasFile[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const nodes: AtlasPerspectiveNode[] = [];
  const unread = files.filter((file) => !file.hasContent);
  const unclassified = files.filter((file) => file.hasContent && file.role === 'other');
  if (profile.confidence === 'low' || profile.kind === 'mixed') {
    nodes.push(
      node(
        'kind',
        'What kind of project is this?',
        'risk',
        files.slice(0, 8).map((file) => file.path),
        profile.summary,
        1,
      ),
    );
  }
  if (unread.length > 0) {
    nodes.push(
      node(
        'unread',
        'What is inside the unread files?',
        'risk',
        unread.slice(0, 16).map((file) => file.path),
        `${unread.length} file${unread.length === 1 ? '' : 's'} had no source text.`,
        unread.length,
      ),
    );
  }
  if (unclassified.length > 0) {
    nodes.push(
      node(
        'unclassified',
        'What do the unclassified files do?',
        'other',
        unclassified.slice(0, 16).map((file) => file.path),
        `${unclassified.length} file${unclassified.length === 1 ? '' : 's'} did not match a known role.`,
        unclassified.length,
      ),
    );
  }
  if (!files.some((file) => file.role === 'test')) {
    nodes.push(
      node(
        'proof',
        'How is a change proven?',
        'risk',
        [],
        'No test files. Ask how this project is checked before shipping.',
        1,
      ),
    );
  }
  if (!files.some((file) => file.role === 'doc' || file.name.toLowerCase() === 'readme.md')) {
    nodes.push(
      node(
        'docs',
        'Where does a new reader start?',
        'other',
        [],
        'No README or docs. The intended reading order is not written down.',
        1,
      ),
    );
  }
  const secrets = files.filter((file) =>
    named(file, /(secret|credential|token|password|apikey|api[-_]?key|\.env)/i),
  );
  if (secrets.length > 0) {
    nodes.push(
      node(
        'secrets',
        'Where do the real secret values live?',
        'risk',
        secrets.slice(0, 12).map((file) => file.path),
        'The files name secrets. The values themselves are outside this map.',
        secrets.length,
      ),
    );
  }
  nodes.push(
    node(
      'runtime',
      'What only shows up while it runs?',
      'service',
      files
        .filter((file) => isEntryFile(file, profile.kind))
        .slice(0, 8)
        .map((file) => file.path),
      'Traffic, feature flags, production data, and undocumented intent are not in the files.',
      1,
    ),
  );
  return perspective(
    'questions',
    'Questions',
    'What Atlas cannot know from the files alone. Treat these as questions for the people who run the project.',
    nodes,
    [],
  );
}
