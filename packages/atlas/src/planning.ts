import type {
  AtlasEdge,
  AtlasFile,
  AtlasHotspotCandidate,
  AtlasPerspective,
  AtlasPerspectiveEdge,
  AtlasPerspectiveNode,
  AtlasProjectProfile,
  AtlasSafetyOverlay,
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

function withDetail(
  nodes: AtlasPerspectiveNode[],
  detail: (item: AtlasPerspectiveNode) => string,
): AtlasPerspectiveNode[] {
  return nodes.map((item) => ({ ...item, detail: detail(item) }));
}

/** A planning board: what to read, what to change carefully, and what to prove next. */
export function planPerspective(
  files: readonly AtlasFile[],
  profile: AtlasProjectProfile,
  hotspots: readonly AtlasHotspotCandidate[],
  safety: AtlasSafetyOverlay,
  deploymentFiles: readonly string[],
): AtlasPerspective {
  const entries = files.filter((file) => isEntryFile(file, profile.kind));
  const careful = hotspots.slice(0, 8).map((item) => item.path);
  const tests = files.filter((file) => file.role === 'test');
  const unguarded = safety.unprotectedEntries.filter((path) =>
    files.some((file) => file.path === path),
  );
  const missing: string[] = [];
  if (tests.length === 0) missing.push('tests');
  if (!files.some((file) => file.role === 'doc' || file.name.toLowerCase() === 'readme.md')) {
    missing.push('docs');
  }
  if (deploymentFiles.length === 0 && !files.some((file) => file.role === 'ci')) {
    missing.push('a ship path');
  }
  const nodes: AtlasPerspectiveNode[] = [];
  if (entries.length > 0) {
    nodes.push(
      node(
        'read',
        'Read these first',
        'ui',
        entries.slice(0, 16).map((file) => file.path),
        `${entries.length} entry file${entries.length === 1 ? '' : 's'} for a ${profile.label.toLowerCase()}`,
        entries.length,
      ),
    );
  }
  if (careful.length > 0) {
    nodes.push(
      node(
        'careful',
        'Change these carefully',
        'risk',
        careful,
        'Hotspots: large, widely imported, or sitting on a cycle.',
        careful.length,
      ),
    );
  }
  if (tests.length > 0) {
    nodes.push(
      node(
        'prove',
        'Prove a change here',
        'service',
        tests.slice(0, 20).map((file) => file.path),
        `${tests.length} test file${tests.length === 1 ? '' : 's'}`,
        tests.length,
      ),
    );
  }
  if (unguarded.length > 0) {
    nodes.push(
      node(
        'guard',
        'Guard these entries',
        'risk',
        unguarded.slice(0, 16),
        `${unguarded.length} entry file${unguarded.length === 1 ? '' : 's'} with no guard import`,
        unguarded.length,
      ),
    );
  }
  if (deploymentFiles.length > 0) {
    nodes.push(
      node(
        'ship',
        'Ship from these files',
        'infra',
        deploymentFiles.slice(0, 16),
        `${deploymentFiles.length} deploy or host file${deploymentFiles.length === 1 ? '' : 's'}`,
        deploymentFiles.length,
      ),
    );
  }
  if (missing.length > 0) {
    nodes.push(
      node(
        'next',
        `Next: add ${missing.join(', ')}`,
        'tooling',
        [],
        `Before planning more work, this project is missing ${missing.join(', ')}.`,
        1,
      ),
    );
  }
  if (nodes.length === 0) {
    nodes.push(
      node(
        'open',
        'Open the largest files',
        'service',
        [...files]
          .sort((a, b) => b.lines - a.lines)
          .slice(0, 8)
          .map((file) => file.path),
        'No entry, hotspot, or test stood out, so start with the largest files.',
        1,
      ),
    );
  }
  const confidence = profile.confidence
    ? ` Atlas is ${profile.confidence}-confidence about the kind.`
    : '';
  return perspective(
    'plan',
    'Plan',
    `A working plan for this ${profile.label.toLowerCase()}: read, change, prove, guard, and ship.${confidence}`,
    nodes,
    [],
  );
}

/** Trust boundary: untrusted input, secrets, network, writes, and dynamic execution. */
export function trustPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'input',
      label:
        profile.kind === 'cli'
          ? 'Command input'
          : profile.kind === 'agent'
            ? 'Prompts and tool input'
            : 'Untrusted input',
      kind: 'ui',
      match: (file) =>
        file.role === 'route' ||
        file.role === 'api' ||
        named(file, /(handler|controller|webhook|upload|parser|argv|stdin|prompt)/i),
    },
    {
      id: 'secrets',
      label: 'Secrets and credentials',
      kind: 'risk',
      match: (file) =>
        named(file, /(secret|credential|token|password|apikey|api[-_]?key|vault)/i) ||
        importsAny(file, /dotenv|vault|keytar|secret/i),
    },
    {
      id: 'network',
      label: 'Outbound network',
      kind: 'infra',
      match: (file) =>
        importsAny(
          file,
          /^(axios|got|node-fetch|undici|requests|httpx|aiohttp|grpc|ws|socket\.io)/i,
        ) || named(file, /(client|http|fetch|rpc|webhook)/i),
    },
    {
      id: 'writes',
      label: 'Writes and side effects',
      kind: 'data',
      match: (file) =>
        named(file, /(write|save|persist|storage|upload|delete|migrate)/i) ||
        importsAny(file, /^(fs|fs-extra|boto3|@aws-sdk)/i),
    },
    {
      id: 'exec',
      label: 'Dynamic execution',
      kind: 'risk',
      match: (file) =>
        named(file, /(eval|exec|spawn|subprocess|shell|sandbox)/i) ||
        importsAny(file, /child_process|subprocess/i),
    },
  ]);
  return perspective(
    'trust',
    'Trust',
    'Where trust changes: untrusted input, secrets, outbound calls, writes, and dynamic execution.',
    withDetail(
      nodes,
      (item) =>
        `${item.files.length} file${item.files.length === 1 ? '' : 's'} on this trust boundary`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function observePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'logs',
      label: 'Logs',
      kind: 'tooling',
      match: (file) =>
        named(file, /(log|logger|logging)/i) ||
        importsAny(file, /winston|pino|bunyan|loguru|structlog|zap|tracing/i),
    },
    {
      id: 'metrics',
      label: 'Metrics',
      kind: 'data',
      match: (file) =>
        named(file, /(metric|prometheus|statsd|telemetry)/i) ||
        importsAny(file, /prom-client|prometheus|statsd|opentelemetry|otel/i),
    },
    {
      id: 'traces',
      label: 'Traces',
      kind: 'api',
      match: (file) =>
        named(file, /(trace|tracing|span|jaeger|zipkin)/i) ||
        importsAny(file, /opentelemetry|jaeger|zipkin|dd-trace|sentry/i),
    },
    {
      id: 'health',
      label: 'Health and readiness',
      kind: 'service',
      match: (file) => named(file, /(health|ready|liveness|readiness|heartbeat)/i),
    },
    {
      id: 'alerts',
      label: 'Alerts and errors',
      kind: 'risk',
      match: (file) =>
        named(file, /(alert|pager|sentry|notify|incident)/i) ||
        importsAny(file, /sentry|pagerduty|opsgenie/i),
    },
  ]);
  return perspective(
    'observe',
    'Observe',
    'How you would see this project while it runs: logs, metrics, traces, health, and alerts.',
    withDetail(
      nodes,
      (item) =>
        `${item.files.length} file${item.files.length === 1 ? '' : 's'} that make runtime visible`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function concurrencyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'workers',
      label:
        profile.kind === 'game' || profile.kind === 'simulation'
          ? 'Simultaneous systems'
          : 'Workers',
      kind: 'service',
      match: (file) => named(file, /(worker|thread|pool|executor|goroutine|actor)/i),
    },
    {
      id: 'locks',
      label: 'Locks and shared state',
      kind: 'risk',
      match: (file) => named(file, /(lock|mutex|semaphore|atomic|critical|rwlock)/i),
    },
    {
      id: 'queues',
      label: 'Queues and channels',
      kind: 'infra',
      match: (file) =>
        named(file, /(queue|channel|pubsub|mailbox|bus)/i) ||
        importsAny(file, /bull|celery|kafkajs|amqplib|nats|redis/i),
    },
    {
      id: 'async',
      label: 'Async boundaries',
      kind: 'api',
      match: (file) => named(file, /(async|await|promise|future|coroutine|stream)/i),
    },
  ]);
  return perspective(
    'concurrency',
    'Concurrency',
    'What can run at the same time: workers, locks, queues, and async boundaries.',
    withDetail(
      nodes,
      (item) => `${item.files.length} file${item.files.length === 1 ? '' : 's'} in concurrent work`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function buildPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'compile',
      label: 'Compile and bundle',
      kind: 'tooling',
      match: (file) =>
        named(
          file,
          /(tsconfig|webpack|vite|rollup|esbuild|babel|cargo|cmake|makefile|gradle|pom\.xml|build\.gradle)/i,
        ) || file.role === 'config',
    },
    {
      id: 'codegen',
      label: 'Generated code',
      kind: 'api',
      match: (file) => named(file, /(generated|codegen|protobuf|\.pb\.|openapi|swagger)/i),
    },
    {
      id: 'package',
      label: 'Package',
      kind: 'infra',
      match: (file) =>
        named(file, /(package\.json|pyproject|setup\.py|Cargo\.toml|go\.mod|Dockerfile|chart)/i),
    },
    {
      id: 'scripts',
      label: 'Build scripts',
      kind: 'service',
      match: (file) => file.role === 'script' || named(file, /(^|\/)(scripts|bin)\//i),
    },
  ]);
  return perspective(
    'build',
    'Build',
    'How source becomes an artifact: compile, generate, package, and the scripts that do it.',
    withDetail(
      nodes,
      (item) => `${item.files.length} file${item.files.length === 1 ? '' : 's'} in the build path`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function timePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'schedule',
      label: 'Schedules',
      kind: 'infra',
      match: (file) => named(file, /(cron|schedule|scheduler|periodic|interval)/i),
    },
    {
      id: 'timeout',
      label: 'Timeouts and deadlines',
      kind: 'risk',
      match: (file) => named(file, /(timeout|deadline|ttl|expire|expiry)/i),
    },
    {
      id: 'cache',
      label: 'Caches',
      kind: 'data',
      match: (file) =>
        named(file, /(cache|memo|ttl)/i) || importsAny(file, /redis|lru-cache|node-cache/i),
    },
    {
      id: 'pace',
      label: 'Debounce and rate limits',
      kind: 'service',
      match: (file) => named(file, /(debounce|throttle|ratelimit|rate[-_]?limit|backoff)/i),
    },
  ]);
  return perspective(
    'time',
    'Time',
    'When work happens: schedules, timeouts, caches, and the limits that pace the system.',
    withDetail(
      nodes,
      (item) =>
        `${item.files.length} file${item.files.length === 1 ? '' : 's'} that depend on time`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

const COST_IMPORT =
  /^(aws-sdk|@aws-sdk|@google-cloud|googleapis|azure|openai|anthropic|stripe|twilio|sendgrid|@sendgrid|snowflake|bigquery|pinecone|weaviate|cohere|replicate)/i;

export function costPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'cloud',
      label: 'Cloud services',
      kind: 'infra',
      match: (file) =>
        importsAny(file, COST_IMPORT) ||
        file.ext === '.tf' ||
        named(file, /(aws|gcp|azure|cloudformation|pulumi)/i),
    },
    {
      id: 'models',
      label: 'Model and GPU calls',
      kind: 'api',
      match: (file) =>
        importsAny(file, /openai|anthropic|cohere|replicate|torch|tensorflow|cuda/i) ||
        named(file, /(gpu|cuda|inference|embedding|llm)/i),
    },
    {
      id: 'paid',
      label: 'Paid APIs',
      kind: 'risk',
      match: (file) =>
        importsAny(file, /stripe|twilio|sendgrid|mapbox|algolia|shopify/i) ||
        named(file, /(billing|payment|invoice|quota|usage)/i),
    },
    {
      id: 'store',
      label: 'Stored data',
      kind: 'data',
      match: (file) =>
        named(file, /(^|\/)(s3|bucket|warehouse|bigquery|snowflake|postgres|mysql|migrations)\b/i) ||
        importsAny(file, /pg|mysql|mongodb|@prisma|snowflake|bigquery/i),
    },
  ]);
  return perspective(
    'cost',
    'Cost',
    'What can spend money or scarce capacity: cloud services, models, paid APIs, and stored data.',
    withDetail(
      nodes,
      (item) =>
        `${item.files.length} file${item.files.length === 1 ? '' : 's'} tied to cost or capacity`,
    ),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

export function unknownPerspective(files: readonly AtlasFile[]): AtlasPerspective {
  const unread = files.filter((file) => !file.hasContent);
  const unclassified = files.filter((file) => file.hasContent && file.role === 'other');
  const nodes: AtlasPerspectiveNode[] = [];
  if (unread.length > 0) {
    nodes.push(
      node(
        'unread',
        'No source text',
        'risk',
        unread.slice(0, 24).map((file) => file.path),
        `${unread.length} file${unread.length === 1 ? '' : 's'} had no readable text, so Atlas could not inspect them`,
        unread.length,
      ),
    );
  }
  if (unclassified.length > 0) {
    nodes.push(
      node(
        'unclassified',
        'Unclassified',
        'other',
        unclassified.slice(0, 24).map((file) => file.path),
        `${unclassified.length} file${unclassified.length === 1 ? '' : 's'} did not match a known role`,
        unclassified.length,
      ),
    );
  }
  if (nodes.length === 0) {
    const readable = files.filter((file) => file.hasContent).slice(0, 12);
    nodes.push(
      node(
        'clear',
        'Atlas could place every file',
        'service',
        readable.map((file) => file.path),
        'Every scanned file had text and a role. Open another view to plan the work.',
        Math.max(readable.length, 1),
      ),
    );
  }
  return perspective(
    'unknown',
    'Unknown',
    'What Atlas could not read or classify. Treat these files as open questions.',
    nodes,
    [],
  );
}
