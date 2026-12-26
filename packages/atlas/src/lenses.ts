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

const LANGUAGE: Record<string, string> = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.mts': 'TypeScript',
  '.cts': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.py': 'Python',
  '.go': 'Go',
  '.rs': 'Rust',
  '.rb': 'Ruby',
  '.php': 'PHP',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.kts': 'Kotlin',
  '.cs': 'C#',
  '.swift': 'Swift',
  '.dart': 'Dart',
  '.ex': 'Elixir',
  '.exs': 'Elixir',
  '.scala': 'Scala',
  '.c': 'C',
  '.h': 'C',
  '.cc': 'C++',
  '.cpp': 'C++',
  '.hpp': 'C++',
  '.lua': 'Lua',
  '.zig': 'Zig',
  '.gd': 'GDScript',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.sol': 'Solidity',
  '.vy': 'Vyper',
  '.astro': 'Astro',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.css': 'CSS',
  '.scss': 'CSS',
  '.r': 'R',
  '.jl': 'Julia',
  '.f': 'Fortran',
  '.f90': 'Fortran',
  '.v': 'Verilog',
  '.sv': 'SystemVerilog',
  '.vhd': 'VHDL',
  '.vhdl': 'VHDL',
  '.liquid': 'Liquid',
};

export function languageOf(file: AtlasFile): string | null {
  return LANGUAGE[file.ext] ?? null;
}

export function isEntryFile(file: AtlasFile, kind: AtlasProjectKind): boolean {
  if (
    (kind === 'static-site' || kind === 'book' || kind === 'course') &&
    (file.role === 'doc' || file.role === 'content' || file.ext === '.md' || file.ext === '.mdx')
  ) {
    return true;
  }
  if (file.role === 'test' || file.role === 'doc') return false;
  if (file.role === 'route' || file.role === 'api') return true;
  if (/(^|\/)(cmd|bin|cli)\//.test(file.path)) return true;
  if (/^(main|cli|index|app|server|manage|bot)\./i.test(file.name)) return true;
  if (
    kind === 'library' &&
    (/^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) || file.path === 'src/lib.rs')
  ) {
    return true;
  }
  if (kind === 'game' && (/\.(tscn|unity)$/i.test(file.path) || file.ext === '.gd')) return true;
  if (
    kind === 'data' &&
    (file.ext === '.ipynb' || /(^|\/)(sources|ingest|notebooks)\//i.test(file.path))
  ) {
    return true;
  }
  if (kind === 'embedded' && (file.ext === '.ino' || /^(main|setup)\./i.test(file.name)))
    return true;
  if (
    kind === 'infra' &&
    (file.ext === '.tf' || /(^|\/)(Chart\.yaml|Pulumi\.ya?ml)$/.test(file.path))
  ) {
    return true;
  }
  if (
    (kind === 'extension' || kind === 'plugin' || kind === 'cms') &&
    /(^|\/)(manifest\.json|background|content|popup|functions\.php|plugin)/i.test(file.path)
  ) {
    return true;
  }
  if (kind === 'chain' && (file.ext === '.sol' || file.ext === '.vy')) return true;
  if (kind === 'bot' && /(^|\/)(bot|commands?|handlers?)\//i.test(file.path)) return true;
  if (
    kind === 'ml' &&
    (file.ext === '.ipynb' || /(^|\/)(train|finetune|inference)[-_.]/i.test(file.name))
  ) {
    return true;
  }
  if (kind === 'science' && ['.r', '.jl', '.m', '.f90', '.ipynb'].includes(file.ext)) return true;
  if (
    kind === 'robotics' &&
    (/(^|\/)launch\//i.test(file.path) || /\.(urdf|xacro)$/i.test(file.path))
  ) {
    return true;
  }
  if (kind === 'hardware' && ['.v', '.sv', '.vhd', '.vhdl'].includes(file.ext)) return true;
  if (kind === 'commerce' && file.ext === '.liquid') return true;
  if (kind === 'serverless' && /(^|\/)(functions|lambda|handlers)\//i.test(file.path)) {
    return true;
  }
  if (kind === 'streaming' && /(producer|consumer|stream)/i.test(file.path)) return true;
  if (kind === 'kernel' && /(^|\/)(boot|init)\//i.test(file.path)) return true;
  if (kind === 'compiler' && /(lex|parse|grammar|driver|main)/i.test(file.path)) return true;
  if (
    kind === 'automation' &&
    (file.role === 'ci' || /(^|\/)\.github\/workflows\//.test(file.path))
  ) {
    return true;
  }
  if (kind === 'agent' && /(agent|prompt|tool|chat|rag)/i.test(file.path)) return true;
  if (kind === 'realtime' && /(socket|channel|realtime|webrtc|presence)/i.test(file.path)) {
    return true;
  }
  if (kind === 'media' && /(ingest|upload|ffmpeg|transcode|encode)/i.test(file.path)) return true;
  if (
    kind === 'wasm' &&
    (['.wasm', '.wat'].includes(file.ext) || /(^|\/)(lib|index)\./.test(file.path))
  ) {
    return true;
  }
  if (kind === 'operator' && /reconcil|controller|crd/i.test(file.path)) return true;
  if (kind === 'simulation' && /(scenario|world|simulat|main)/i.test(file.path)) return true;
  if (kind === 'analytics' && /(dashboard|report|chart)/i.test(file.path)) return true;
  if (kind === 'search' && /(query|search|index)/i.test(file.path)) return true;
  if (kind === 'notebook' && (file.ext === '.ipynb' || file.ext === '.qmd')) return true;
  if (
    (kind === 'design-system' || kind === 'sdk') &&
    (['component', 'ui', 'tokens'].includes(file.role) ||
      /^(src\/)?(index|lib)\.[^.]+$/.test(file.path))
  ) {
    return true;
  }
  if (kind === 'iot' && /(device|mqtt|sensor|gateway)/i.test(file.path)) return true;
  if (kind === 'home' && /(automat|custom_components|configuration\.yaml)/i.test(file.path)) {
    return true;
  }
  if (kind === 'graphics' && /(scene|shader|render|main)/i.test(file.path)) return true;
  if (kind === 'audio' && /(audio|plugin|synth|main)/i.test(file.path)) return true;
  if (kind === 'pcb' && /\.(kicad_pcb|kicad_sch|kicad_pro)$/i.test(file.path)) return true;
  if (kind === 'cad' && /\.(scad|fcstd|step)$/i.test(file.path)) return true;
  if (kind === 'action' && (file.name === 'action.yml' || file.name === 'action.yaml')) return true;
  if (kind === 'protocol' && /(openapi|swagger|\.proto$|\.graphql$)/i.test(file.path)) return true;
  if (kind === 'proxy' && /(nginx|caddy|envoy|haproxy)/i.test(file.path)) return true;
  if (kind === 'observability' && /(dashboard|alert|grafana)/i.test(file.path)) return true;
  if (kind === 'nix' && (file.name === 'flake.nix' || file.ext === '.nix')) return true;
  if (kind === 'workflow' && /(dag|workflow|schedule)/i.test(file.path)) return true;
  if (kind === 'devtools' && (file.role === 'script' || /(lsp|cli|lint)/i.test(file.path))) {
    return true;
  }
  if ((kind === 'gis' || kind === 'bio' || kind === 'dataset') && file.role === 'data') return true;
  if (kind === 'mcp' && /(tool|mcp|server)/i.test(file.path)) return true;
  if (kind === 'microservices' && /^services\//.test(file.path) && file.role === 'script') {
    return true;
  }
  if (kind === 'etl' && /(extract|ingest|source)/i.test(file.path)) return true;
  if (kind === 'queue' && /(producer|consumer|queue|worker)/i.test(file.path)) return true;
  if (kind === 'gitops' && /(cluster|application|kustomization)/i.test(file.path)) return true;
  if (kind === 'payments' && /(checkout|webhook|payment)/i.test(file.path)) return true;
  if (kind === 'identity' && /(login|oauth|token|session)/i.test(file.path)) return true;
  if (kind === 'mod' && /(init|hook|fabric|forge)/i.test(file.path)) return true;
  if (kind === 'industrial' && /(plc|controller|scada)/i.test(file.path)) return true;
  if (kind === 'rag' && /(retriev|embed|query|rag|index)/i.test(file.path)) return true;
  if (kind === 'eval' && /(eval|score|benchmark|case)/i.test(file.path)) return true;
  if (kind === 'crawler' && /(spider|crawl|fetch|seed)/i.test(file.path)) return true;
  if (kind === 'dashboard' && /(admin|dashboard|console)/i.test(file.path)) return true;
  if (kind === 'ledger' && /(ledger|journal|post|account)/i.test(file.path)) return true;
  if (kind === 'healthcare' && /(fhir|patient|dicom|ehr|intake)/i.test(file.path)) return true;
  if (kind === 'xr' && /(scene|session|xr|headset)/i.test(file.path)) return true;
  if (kind === 'vision' && /(detect|camera|frame|vision)/i.test(file.path)) return true;
  if (kind === 'speech' && /(asr|tts|speech|voice|audio)/i.test(file.path)) return true;
  if (kind === 'pwa' && /(service[-_]?worker|manifest|index)/i.test(file.path)) return true;
  if (kind === 'lsp' && /(server|protocol|lsp|handler)/i.test(file.path)) return true;
  if (kind === 'linter' && /(rule|lint|cli|check)/i.test(file.path)) return true;
  if (kind === 'serving' && /(serve|infer|predict|generate)/i.test(file.path)) return true;
  if (kind === 'dataapp' && /(app|dashboard|page)\./i.test(file.name)) return true;
  if (kind === 'research' && (file.ext === '.tex' || file.ext === '.qmd' || file.ext === '.bib')) {
    return true;
  }
  if (kind === 'chat' && /(room|message|inbox|chat)/i.test(file.path)) return true;
  if (kind === 'webrtc' && /(signal|peer|sfu|track)/i.test(file.path)) return true;
  if (kind === 'gpu' && (['.cu', '.cuh'].includes(file.ext) || /(kernel|launch)/i.test(file.path))) {
    return true;
  }
  if (kind === 'hpc' && /(slurm|mpi|sbatch|rank)/i.test(file.path)) return true;
  if (kind === 'crm' && /(ticket|inbox|crm|contact)/i.test(file.path)) return true;
  if (kind === 'pos' && /(pos|till|cart|tender|receipt)/i.test(file.path)) return true;
  if (kind === 'logistics' && /(dispatch|route|fleet|order)/i.test(file.path)) return true;
  if (kind === 'privacy' && /(consent|privacy|notice|choice)/i.test(file.path)) return true;
  if (kind === 'sre' && /(slo|alert|runbook|incident)/i.test(file.path)) return true;
  return false;
}

function walkFrom(
  files: readonly AtlasFile[],
  seeds: readonly string[],
  limit = 3,
): Map<string, number> {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const depth = new Map<string, number>();
  const queue = [...seeds];
  for (const path of seeds) depth.set(path, 0);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = depth.get(path) ?? 0;
    if (current >= limit) continue;
    for (const next of byPath.get(path)?.imports ?? []) {
      if (!byPath.has(next) || depth.has(next)) continue;
      depth.set(next, current + 1);
      queue.push(next);
    }
  }
  return depth;
}

function startCopy(kind: AtlasProjectKind): { label: string; summary: string } {
  if (kind === 'library') {
    return {
      label: 'Read first',
      summary: 'The public entry, then the modules it pulls in, then the core.',
    };
  }
  if (kind === 'cli') {
    return {
      label: 'Run first',
      summary: 'The commands a person runs, then the code those commands call.',
    };
  }
  if (kind === 'api') {
    return {
      label: 'Open first',
      summary: 'The handlers a new reader should open, then the services behind them.',
    };
  }
  if (kind === 'infra') {
    return {
      label: 'Apply first',
      summary: 'Root modules and environments, then the modules they call.',
    };
  }
  if (kind === 'game') {
    return {
      label: 'Play first',
      summary: 'The scenes and loop a player reaches, then the scripts behind them.',
    };
  }
  if (kind === 'ml') {
    return {
      label: 'Train first',
      summary: 'The training entry, then the data and model code it calls.',
    };
  }
  if (kind === 'science') {
    return {
      label: 'Read first',
      summary: 'The analysis a researcher opens, then the data behind it.',
    };
  }
  if (kind === 'robotics') {
    return {
      label: 'Launch first',
      summary: 'Launch files, then the nodes and control they start.',
    };
  }
  if (kind === 'hardware') {
    return {
      label: 'Open first',
      summary: 'Top modules, then the RTL and constraints behind them.',
    };
  }
  if (kind === 'serverless') {
    return { label: 'Invoke first', summary: 'The handlers an event calls, then the shared code.' };
  }
  if (kind === 'compiler') {
    return {
      label: 'Read first',
      summary: 'The driver, then the lexer, parser, and later passes.',
    };
  }
  if (kind === 'agent') {
    return {
      label: 'Ask first',
      summary: 'The agent loop, then the tools and memory it calls.',
    };
  }
  if (kind === 'realtime') {
    return {
      label: 'Connect first',
      summary: 'The socket or channel entry, then the handlers behind it.',
    };
  }
  if (kind === 'operator') {
    return {
      label: 'Reconcile first',
      summary: 'The reconciler, then the resources it reads and writes.',
    };
  }
  if (kind === 'notebook') {
    return { label: 'Open first', summary: 'The notebooks, then the data and scripts they use.' };
  }
  if (kind === 'design-system') {
    return {
      label: 'Use first',
      summary: 'Tokens and public components, then the docs that show them.',
    };
  }
  if (kind === 'sdk' || kind === 'protocol') {
    return { label: 'Call first', summary: 'The public client or spec, then the generated code.' };
  }
  if (kind === 'action') {
    return { label: 'Run first', summary: 'The action metadata, then the entry it runs.' };
  }
  if (kind === 'nix') {
    return { label: 'Build first', summary: 'The flake outputs, then the modules they use.' };
  }
  return {
    label: 'Start',
    summary:
      'A reading order for someone new: entries first, then what they import, then the core.',
  };
}

export function startPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const entries = files.filter((file) => isEntryFile(file, profile.kind));
  const seeds = (
    entries.length > 0
      ? entries
      : files.filter((file) => file.dependents.length === 0 && file.role !== 'test')
  )
    .slice()
    .sort(
      (a, b) => b.dependents.length - a.dependents.length || b.imports.length - a.imports.length,
    )
    .slice(0, 16)
    .map((file) => file.path);
  const depth = walkFrom(files, seeds, 3);
  const buckets = [
    {
      id: 'first',
      label: 'Open these first',
      kind: 'ui',
      match: (file: AtlasFile) => depth.get(file.path) === 0,
    },
    {
      id: 'next',
      label: 'Then these',
      kind: 'service',
      match: (file: AtlasFile) => depth.get(file.path) === 1,
    },
    {
      id: 'deeper',
      label: 'Then the rest of the path',
      kind: 'service',
      match: (file: AtlasFile) => (depth.get(file.path) ?? -1) >= 2,
    },
    {
      id: 'core',
      label: 'Shared core',
      kind: 'data',
      match: (file: AtlasFile) => file.dependents.length >= 4 && file.role !== 'test',
    },
  ];
  const { nodes, groupOf } = take(files, buckets);
  const copy = startCopy(profile.kind);
  return perspective(
    'start',
    copy.label,
    copy.summary,
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} on this reading step`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

const NETWORK =
  /^(axios|node-fetch|undici|got|ky|requests|httpx|aiohttp|reqwest|ureq|faraday|net\/http)$/i;
const STORAGE =
  /^(pg|postgres|mysql2?|sqlite3?|redis|ioredis|mongodb|mongoose|prisma|@prisma\/client|sqlalchemy|psycopg2?|diesel|gorm|drizzle-orm)$/i;
const QUEUE = /^(bull|bullmq|celery|rq|kafkajs|amqplib|nats|@aws-sdk\/client-sqs)$/i;
const HOST = /^(vscode|electron|chrome-types|@types\/chrome)$/i;
const ENV = /^(dotenv|envalid|python-dotenv)$/i;

function externalHit(file: AtlasFile, pattern: RegExp): boolean {
  return file.externalImports.some(
    (name) => pattern.test(name.split('/').pop() ?? name) || pattern.test(name),
  );
}

export function outsidePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'network',
      label: 'Network calls',
      kind: 'api',
      match: (file) =>
        externalHit(file, NETWORK) ||
        file.externalImports.some((name) => /http|fetch|axios/i.test(name)),
    },
    {
      id: 'storage',
      label: 'Databases and stores',
      kind: 'data',
      match: (file) =>
        externalHit(file, STORAGE) ||
        file.role === 'schema' ||
        /(^|\/)(migrations|repositories)\//i.test(file.path),
    },
    {
      id: 'queues',
      label: 'Queues and jobs',
      kind: 'service',
      match: (file) =>
        externalHit(file, QUEUE) || /(^|\/)(jobs|workers|queues|consumers)\//i.test(file.path),
    },
    {
      id: 'host',
      label: 'Host and device APIs',
      kind: 'tooling',
      match: (file) =>
        externalHit(file, HOST) ||
        /(^|\/)(android|ios|src-tauri)\//i.test(file.path) ||
        file.ext === '.ino',
    },
    {
      id: 'env',
      label: 'Environment and secrets',
      kind: 'infra',
      match: (file) =>
        externalHit(file, ENV) ||
        /(^|\/)\.env(\.|$)/.test(file.path) ||
        /(^|\/)(secrets?|credentials)\b/i.test(file.path),
    },
    {
      id: 'packages',
      label: 'Outside packages',
      kind: 'other',
      match: (file) => file.externalImports.length > 0 && file.role !== 'test',
    },
  ]);
  return perspective(
    'outside',
    'Outside',
    'How this project reaches past its own files: network, storage, jobs, hosts, secrets, and packages.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} that touch something outside the repo`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function impactPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const ranked = files
    .filter((file) => file.role !== 'test' && file.dependents.length > 0)
    .sort((a, b) => b.dependents.length - a.dependents.length || b.lines - a.lines);
  const epic = ranked.slice(0, 8);
  const epicSet = new Set(epic.map((file) => file.path));
  const first = files.filter(
    (file) => !epicSet.has(file.path) && file.imports.some((path) => epicSet.has(path)),
  );
  const firstSet = new Set(first.map((file) => file.path));
  const second = files.filter(
    (file) =>
      !epicSet.has(file.path) &&
      !firstSet.has(file.path) &&
      file.imports.some((path) => firstSet.has(path)),
  );
  const nodes: AtlasPerspectiveNode[] = [];
  if (epic.length > 0) {
    nodes.push(
      node(
        'epicenter',
        'Change these carefully',
        'risk',
        epic.map((file) => file.path),
        'The files the most other files import. A change here travels furthest.',
        epic.reduce((sum, file) => sum + file.dependents.length, 0),
      ),
    );
  }
  if (first.length > 0) {
    nodes.push(
      node(
        'first',
        'Hit next',
        'service',
        first.map((file) => file.path),
        'Files that import the epicenter directly.',
        first.length,
      ),
    );
  }
  if (second.length > 0) {
    nodes.push(
      node(
        'second',
        'Hit after that',
        'other',
        second.map((file) => file.path),
        'Files one more import away from the epicenter.',
        second.length,
      ),
    );
  }
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  return perspective(
    'impact',
    'Impact',
    'If you change the center, this is how far the change walks through imports.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function hasAny(files: readonly AtlasFile[], match: (file: AtlasFile) => boolean): AtlasFile[] {
  return files.filter(match);
}

export function gapsPerspective(
  files: readonly AtlasFile[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const checks: Array<{ id: string; label: string; found: AtlasFile[]; missing: string }> = [
    {
      id: 'tests',
      label: 'Tests',
      found: hasAny(files, (file) => file.role === 'test'),
      missing: 'No test files. Add a check before the next change.',
    },
    {
      id: 'docs',
      label: 'Docs',
      found: hasAny(
        files,
        (file) => file.role === 'doc' || file.name.toLowerCase() === 'readme.md',
      ),
      missing: 'No README or docs. A new reader has nowhere to start.',
    },
    {
      id: 'ship',
      label: 'Build or CI',
      found: hasAny(files, (file) => file.role === 'ci' || file.role === 'config'),
      missing: 'No build, CI, or project config stood out.',
    },
  ];
  if (profile.kind === 'api' || profile.entries?.includes('http')) {
    checks.push({
      id: 'handlers',
      label: 'HTTP handlers',
      found: hasAny(files, (file) => file.role === 'api'),
      missing: 'No HTTP handlers were classified.',
    });
  }
  if (profile.kind === 'library') {
    checks.push({
      id: 'public',
      label: 'Public entry',
      found: hasAny(
        files,
        (file) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) || file.path === 'src/lib.rs',
      ),
      missing: 'No public entry file. Callers will not know where to import from.',
    });
  }
  if (profile.kind === 'mobile' || profile.kind === 'desktop') {
    checks.push({
      id: 'screens',
      label: 'Screens',
      found: hasAny(
        files,
        (file) => file.role === 'route' || ['ui', 'component', 'layout'].includes(file.role),
      ),
      missing: 'No screens or windows were classified.',
    });
  }
  if (profile.kind === 'infra') {
    checks.push({
      id: 'envs',
      label: 'Environments',
      found: hasAny(files, (file) => /(^|\/)(envs|environments|overlays)\//i.test(file.path)),
      missing: 'No environment folders. Staging and production may be mixed together.',
    });
  }
  if (profile.kind === 'game') {
    checks.push({
      id: 'scenes',
      label: 'Scenes',
      found: hasAny(
        files,
        (file) => /\.(tscn|unity)$/i.test(file.path) || /(^|\/)scenes\//i.test(file.path),
      ),
      missing: 'No scene files. The playable surface is hard to find.',
    });
  }
  if (profile.kind === 'chain') {
    checks.push({
      id: 'contracts',
      label: 'Contracts',
      found: hasAny(files, (file) => file.ext === '.sol' || file.ext === '.vy'),
      missing: 'No contract sources.',
    });
  }
  if (profile.kind === 'data' || profile.kind === 'science') {
    checks.push({
      id: 'schemas',
      label: 'Schemas or notebooks',
      found: hasAny(
        files,
        (file) => file.role === 'schema' || file.role === 'data' || file.ext === '.ipynb',
      ),
      missing: 'No schemas, notebooks, or data files.',
    });
  }
  if (profile.kind === 'ml') {
    checks.push({
      id: 'train',
      label: 'Training entry',
      found: hasAny(
        files,
        (file) => file.ext === '.ipynb' || /(train|finetune|fit)/i.test(file.path),
      ),
      missing: 'No training entry. The model path is hard to find.',
    });
  }
  if (profile.kind === 'hardware') {
    checks.push({
      id: 'rtl',
      label: 'RTL',
      found: hasAny(files, (file) => ['.v', '.sv', '.vhd', '.vhdl'].includes(file.ext)),
      missing: 'No hardware description files.',
    });
  }
  if (profile.kind === 'robotics') {
    checks.push({
      id: 'launch',
      label: 'Launch or description',
      found: hasAny(
        files,
        (file) => /(^|\/)launch\//i.test(file.path) || /\.(urdf|xacro)$/i.test(file.path),
      ),
      missing: 'No launch file or robot description.',
    });
  }
  if (profile.kind === 'serverless') {
    checks.push({
      id: 'handlers',
      label: 'Handlers',
      found: hasAny(
        files,
        (file) => file.role === 'api' || /(^|\/)(functions|lambda|handlers)\//i.test(file.path),
      ),
      missing: 'No function handlers.',
    });
  }
  if (profile.kind === 'commerce') {
    checks.push({
      id: 'storefront',
      label: 'Storefront',
      found: hasAny(files, (file) => file.ext === '.liquid' || file.role === 'route'),
      missing: 'No storefront templates or pages.',
    });
  }
  if (profile.kind === 'agent') {
    checks.push({
      id: 'loop',
      label: 'Agent loop',
      found: hasAny(files, (file) => /(agent|prompt|tool|chat)/i.test(file.path)),
      missing: 'No agent, prompt, or tool files. The turn path is hard to find.',
    });
  }
  if (profile.kind === 'realtime') {
    checks.push({
      id: 'sockets',
      label: 'Sockets',
      found: hasAny(files, (file) => /(socket|channel|realtime|webrtc)/i.test(file.path)),
      missing: 'No socket or channel files.',
    });
  }
  if (profile.kind === 'operator') {
    checks.push({
      id: 'reconcile',
      label: 'Reconciler',
      found: hasAny(files, (file) => /reconcil|controller/i.test(file.path)),
      missing: 'No reconciler. The control loop is hard to find.',
    });
  }
  if (profile.kind === 'search') {
    checks.push({
      id: 'index',
      label: 'Index',
      found: hasAny(files, (file) => /(index|query|search)/i.test(file.path)),
      missing: 'No indexer or query files.',
    });
  }
  if (profile.kind === 'notebook') {
    checks.push({
      id: 'notebooks',
      label: 'Notebooks',
      found: hasAny(files, (file) => file.ext === '.ipynb' || file.ext === '.qmd'),
      missing: 'No notebooks. The analysis path is hard to find.',
    });
  }
  if (profile.kind === 'design-system') {
    checks.push({
      id: 'components',
      label: 'Components',
      found: hasAny(files, (file) => ['component', 'ui'].includes(file.role)),
      missing: 'No components. The public surface is hard to find.',
    });
  }
  if (profile.kind === 'sdk' || profile.kind === 'protocol') {
    checks.push({
      id: 'contract',
      label: 'Public contract',
      found: hasAny(
        files,
        (file) =>
          /(openapi|swagger|\.proto$|sdk|client)/i.test(file.path) ||
          /^(src\/)?(index|lib)\.[^.]+$/.test(file.path),
      ),
      missing: 'No public client or spec.',
    });
  }
  if (profile.kind === 'action') {
    checks.push({
      id: 'action',
      label: 'Action metadata',
      found: hasAny(files, (file) => file.name === 'action.yml' || file.name === 'action.yaml'),
      missing: 'No action.yml. Callers will not know the inputs.',
    });
  }
  if (profile.kind === 'workflow') {
    checks.push({
      id: 'dags',
      label: 'Workflows',
      found: hasAny(files, (file) => /(dag|workflow|schedule)/i.test(file.path)),
      missing: 'No DAG or workflow files. The run path is hard to find.',
    });
  }
  if (profile.kind === 'mcp') {
    checks.push({
      id: 'tools',
      label: 'Tools',
      found: hasAny(files, (file) => /(tool|mcp)/i.test(file.path)),
      missing: 'No MCP tools. A client will not know what it can call.',
    });
  }
  if (profile.kind === 'payments') {
    checks.push({
      id: 'ledger',
      label: 'Ledger or webhook',
      found: hasAny(files, (file) => /(ledger|webhook|payment)/i.test(file.path)),
      missing: 'No ledger or webhook. Money movement is hard to follow.',
    });
  }
  if (profile.kind === 'identity') {
    checks.push({
      id: 'tokens',
      label: 'Tokens or sessions',
      found: hasAny(files, (file) => /(token|session|oauth|login)/i.test(file.path)),
      missing: 'No token or session files. Sign-in is hard to follow.',
    });
  }
  if (profile.kind === 'microservices') {
    checks.push({
      id: 'services',
      label: 'Services',
      found: hasAny(files, (file) => /^services\//.test(file.path)),
      missing: 'No services folder. The split between services is hard to see.',
    });
  }
  if (profile.kind === 'etl') {
    checks.push({
      id: 'pipeline',
      label: 'Extract, transform, or load',
      found: hasAny(files, (file) => /(extract|transform|load|etl)/i.test(file.path)),
      missing: 'No extract, transform, or load files. The pipeline path is hard to follow.',
    });
  }
  if (profile.kind === 'queue') {
    checks.push({
      id: 'consumers',
      label: 'Consumers',
      found: hasAny(files, (file) => /(consumer|worker|queue)/i.test(file.path)),
      missing: 'No consumers. Work sitting on a queue has nowhere to go.',
    });
  }
  if (profile.kind === 'gitops') {
    checks.push({
      id: 'clusters',
      label: 'Cluster apps',
      found: hasAny(files, (file) =>
        /(cluster|application|kustomization|argocd|flux)/i.test(file.path),
      ),
      missing: 'No cluster or application files.',
    });
  }

  const nodes: AtlasPerspectiveNode[] = [];
  for (const check of checks) {
    if (check.found.length > 0) {
      nodes.push(
        node(
          check.id,
          check.label,
          'service',
          check.found.map((file) => file.path),
          `${check.found.length} file${check.found.length === 1 ? '' : 's'} cover this.`,
          check.found.length,
        ),
      );
    } else {
      nodes.push(
        node(
          `missing-${check.id}`,
          `Missing ${check.label.toLowerCase()}`,
          'risk',
          [],
          check.missing,
          1,
        ),
      );
    }
  }
  return perspective(
    'gaps',
    'Gaps',
    'What this kind of project usually has, and what this one is missing.',
    nodes,
    [],
  );
}

export function languagesPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const groups = new Map<string, string[]>();
  for (const file of files) {
    const language = languageOf(file);
    if (!language) continue;
    const list = groups.get(language) ?? [];
    list.push(file.path);
    groups.set(language, list);
  }
  const bridges = files.filter((file) => {
    const language = languageOf(file);
    if (!language) return false;
    return file.imports.some((path) => {
      const other = byPath.get(path);
      const otherLanguage = other ? languageOf(other) : null;
      return Boolean(otherLanguage && otherLanguage !== language);
    });
  });
  const nodes = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 10)
    .map(([language, paths]) =>
      node(language, language, 'service', paths, `${paths.length} ${language} files`, paths.length),
    );
  if (bridges.length > 0) {
    nodes.push(
      node(
        'bridges',
        'Language bridges',
        'api',
        bridges.map((file) => file.path),
        'Files that import a different language.',
        bridges.length,
      ),
    );
  }
  if (groups.size < 2 && bridges.length === 0) {
    return perspective(
      'languages',
      'Languages',
      'The languages in this project, and the files that join them.',
      [],
      [],
    );
  }
  const groupOf = new Map<string, string>();
  for (const item of nodes) {
    if (item.id === 'bridges') continue;
    for (const path of item.files) groupOf.set(path, item.id);
  }
  return perspective(
    'languages',
    'Languages',
    'The languages in this project, and the files that join one language to another.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function orphansPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const orphans = files.filter((file) => {
    if (file.dependents.length > 0) return false;
    if (['test', 'doc', 'config', 'ci', 'asset', 'content', 'route', 'api'].includes(file.role))
      return false;
    if (isEntryFile(file, profile.kind)) return false;
    return true;
  });
  const groups = new Map<string, string[]>();
  for (const file of orphans) {
    const key = file.dir === '.' ? 'root' : file.dir.split('/')[0]!;
    const list = groups.get(key) ?? [];
    list.push(file.path);
    groups.set(key, list);
  }
  const nodes = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 12)
    .map(([id, paths]) =>
      node(
        id,
        id === 'root' ? 'Project root' : id,
        'other',
        paths,
        `${paths.length} file${paths.length === 1 ? '' : 's'} nothing else imports`,
        paths.length,
      ),
    );
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  return perspective(
    'orphans',
    'Loose files',
    'Files nothing imports and that are not an entry. Useful when planning a cleanup.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function graphJourney(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
  copy: { label: string; summary: string },
): AtlasPerspective | null {
  const entries = files.filter((file) => isEntryFile(file, profile.kind)).map((file) => file.path);
  if (entries.length === 0) return null;
  const depth = walkFrom(files, entries, 4);
  const reached = new Set(depth.keys());
  const { nodes, groupOf } = take(files, [
    {
      id: 'entry',
      label: 'Entry',
      kind: 'ui',
      match: (file) => depth.get(file.path) === 0,
    },
    {
      id: 'next',
      label: 'Called next',
      kind: 'service',
      match: (file) => depth.get(file.path) === 1,
    },
    {
      id: 'deeper',
      label: 'Further in',
      kind: 'service',
      match: (file) =>
        (depth.get(file.path) ?? -1) >= 2 && !['schema', 'data', 'test'].includes(file.role),
    },
    {
      id: 'data',
      label: 'Data',
      kind: 'data',
      match: (file) => reached.has(file.path) && ['schema', 'data', 'content'].includes(file.role),
    },
    {
      id: 'checks',
      label: 'Checks',
      kind: 'tooling',
      match: (file) => file.role === 'test' && file.imports.some((path) => reached.has(path)),
    },
  ]);
  if (nodes.length < 2) return null;
  return perspective(
    'journey',
    copy.label,
    copy.summary,
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} on this step of the path`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}
