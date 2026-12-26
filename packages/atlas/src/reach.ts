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

function detailFor(files: readonly AtlasFile[]): string {
  const names = files.slice(0, 2).map((file) => file.name);
  const count = `${files.length} file${files.length === 1 ? '' : 's'}`;
  return names.length > 0 ? `${count} · ${names.join(', ')}` : count;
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
        detailFor(matched),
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

function promiseCopy(kind: AtlasProjectKind): string {
  if (kind === 'library' || kind === 'sdk' || kind === 'design-system') {
    return 'What this package claims to offer, and the public surface that actually delivers it.';
  }
  if (kind === 'cli' || kind === 'linter' || kind === 'devtools') {
    return 'What the tool claims to do, and the commands that actually do it.';
  }
  if (
    kind === 'api' ||
    kind === 'mcp' ||
    kind === 'laravel' ||
    kind === 'django' ||
    kind === 'rails'
  ) {
    return 'What the service claims to do, and the endpoints that actually do it.';
  }
  return 'What the project claims to do, and the surface that actually delivers it.';
}

/** The gap between the stated promise and the surface that delivers it. */
export function promisePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  return finish(
    'promise',
    'Promise',
    promiseCopy(profile.kind),
    files,
    edges,
    take(files, [
      {
        id: 'claim',
        label: 'Stated promise',
        kind: 'other',
        match: (file) =>
          file.role === 'doc' || named(file, /^(readme|about|overview|purpose|mission)/i),
      },
      {
        id: 'surface',
        label: 'Delivered surface',
        kind: 'api',
        match: (file) =>
          ['route', 'api'].includes(file.role) ||
          (file.exportsList.length > 0 && file.dependents.length === 0) ||
          named(file, /(^|\/)(cmd|bin|cli)\//i),
      },
      {
        id: 'examples',
        label: 'Shown to others',
        kind: 'tooling',
        match: (file) => named(file, /(^|\/)(examples?|samples?|demos?|docs)\//i),
      },
      {
        id: 'proof',
        label: 'Checked promise',
        kind: 'tooling',
        match: (file) => file.role === 'test',
      },
    ]),
    'Atlas could not separate the stated promise from the delivered surface.',
  );
}

function firstRunCopy(kind: AtlasProjectKind): string {
  if (kind === 'mobile' || kind === 'unity' || kind === 'godot' || kind === 'unreal') {
    return 'How a new person installs the app, opens it, and knows the first run worked.';
  }
  if (kind === 'infra' || kind === 'terraform' || kind === 'kubernetes' || kind === 'helm') {
    return 'How a new person gets credentials, plans a change, and knows the apply worked.';
  }
  if (kind === 'library' || kind === 'sdk') {
    return 'How a new person installs the package, runs the example, and knows it worked.';
  }
  return 'How a new person installs, starts, and checks that the project actually runs.';
}

/** The first hour: install, start, and a check that the project runs. */
export function firstRunPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  return finish(
    'firstrun',
    'First run',
    firstRunCopy(profile.kind),
    files,
    edges,
    take(files, [
      {
        id: 'install',
        label: 'Install',
        kind: 'tooling',
        match: (file) =>
          /^(package\.json|composer\.json|pyproject\.toml|cargo\.toml|go\.mod|gemfile|pubspec\.yaml|pom\.xml|build\.gradle.*|.*\.csproj)$/i.test(
            file.name,
          ),
      },
      {
        id: 'env',
        label: 'Local settings',
        kind: 'config',
        match: (file) =>
          named(file, /(\.env\.example|\.env\.sample|config\.example|settings\.example)/i),
      },
      {
        id: 'start',
        label: 'Start',
        kind: 'api',
        match: (file) =>
          file.role === 'script' ||
          named(file, /^(makefile|justfile|procfile|artisan|manage\.py|main\.(go|rs|py|dart))$/i),
      },
      {
        id: 'check',
        label: 'Proof it ran',
        kind: 'tooling',
        match: (file) =>
          named(file, /(health|smoke|ready|ping)/i) ||
          (file.role === 'test' && named(file, /(smoke|e2e|health)/i)),
      },
      {
        id: 'guide',
        label: 'Setup notes',
        kind: 'other',
        match: (file) => named(file, /(readme|setup|install|getting[-_]?started|contribut)/i),
      },
    ]),
    'Atlas did not find install, start, or setup files.',
  );
}

const SERVICE =
  /(stripe|paypal|braintree|sendgrid|mailgun|postmark|twilio|openai|anthropic|aws-sdk|@aws-sdk|googleapis|firebase|sentry|datadog|slack|shopify|algolia|mapbox|auth0|okta|supabase|plaid|square)/i;

/** Outside services the project calls while it runs. */
export function integrationsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'integrations',
    'Integrations',
    'Outside services this project calls: payments, mail, auth, models, maps, and telemetry.',
    files,
    edges,
    take(files, [
      {
        id: 'pay',
        label: 'Payments',
        kind: 'api',
        match: (file) =>
          importsNamed(file, /(stripe|paypal|braintree|plaid|square)/i) ||
          named(file, /(stripe|paypal|checkout|billing)/i),
      },
      {
        id: 'message',
        label: 'Mail and messages',
        kind: 'service',
        match: (file) =>
          importsNamed(file, /(sendgrid|mailgun|postmark|twilio|slack|nodemailer)/i) ||
          named(file, /(mailer|sms|notify|slack)/i),
      },
      {
        id: 'identity',
        label: 'Identity providers',
        kind: 'security',
        match: (file) =>
          importsNamed(file, /(auth0|okta|clerk|firebase|supabase)/i) ||
          named(file, /(oauth|oidc|sso)/i),
      },
      {
        id: 'model',
        label: 'Model providers',
        kind: 'ai',
        match: (file) =>
          importsNamed(file, /(openai|anthropic|huggingface|cohere)/i) ||
          named(file, /(openai|anthropic|llm)/i),
      },
      {
        id: 'cloud',
        label: 'Cloud and data services',
        kind: 'infra',
        match: (file) =>
          importsNamed(file, SERVICE) || named(file, /(^|\/)(integrations?|clients?|vendors?)\//i),
      },
      {
        id: 'watch',
        label: 'Telemetry',
        kind: 'tooling',
        match: (file) =>
          importsNamed(file, /(sentry|datadog|opentelemetry|newrelic)/i) ||
          named(file, /(sentry|telemetry|tracing)/i),
      },
    ]),
    'Atlas did not find calls to outside services.',
  );
}

/** How a change becomes a version other people can take. */
export function releasePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const summary =
    profile.kind === 'library' || profile.kind === 'sdk' || profile.kind === 'design-system'
      ? 'How a change becomes a published package: version, notes, and the release path.'
      : 'How a change becomes a version: notes, tags, publish steps, and release checks.';
  return finish(
    'release',
    'Release',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'version',
        label: 'Version',
        kind: 'config',
        match: (file) =>
          /^(package\.json|composer\.json|pyproject\.toml|cargo\.toml|pubspec\.yaml|.*\.csproj)$/i.test(
            file.name,
          ) || named(file, /(^|\/)(version|VERSION)$/i),
      },
      {
        id: 'notes',
        label: 'Release notes',
        kind: 'other',
        match: (file) => named(file, /(changelog|history|releases?|news)/i),
      },
      {
        id: 'publish',
        label: 'Publish path',
        kind: 'tooling',
        match: (file) =>
          named(file, /(changeset|publish|release|goreleaser|semantic-release)/i) ||
          (file.role === 'ci' && named(file, /(release|publish|deploy)/i)),
      },
      {
        id: 'check',
        label: 'Release checks',
        kind: 'tooling',
        match: (file) => file.role === 'test' || file.role === 'ci',
      },
    ]),
    'Atlas did not find version, changelog, or publish files.',
  );
}

/** Work that starts without a person: clocks, queues, frames, and interrupts. */
export function schedulePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const summary =
    profile.kind === 'game' ||
    profile.kind === 'unity' ||
    profile.kind === 'godot' ||
    profile.kind === 'unreal'
      ? 'The loop, timers, and events that keep the game moving without a click.'
      : profile.kind === 'embedded' || profile.kind === 'robotics' || profile.kind === 'iot'
        ? 'Interrupts, timers, and loops that run without a person.'
        : 'Work that starts on a clock, a queue, or an event instead of a click.';
  return finish(
    'schedule',
    'Schedule',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'clock',
        label: 'Clocks and cron',
        kind: 'service',
        match: (file) => named(file, /(cron|schedule|clock|timer|beat|periodic)/i),
      },
      {
        id: 'queue',
        label: 'Queues and jobs',
        kind: 'api',
        match: (file) => named(file, /(queue|job|worker|consumer|sidekiq|celery|bull)/i),
      },
      {
        id: 'loop',
        label: 'Loops and frames',
        kind: 'ui',
        match: (file) => named(file, /(loop|frame|tick|update|fixedupdate|interrupt|isr)/i),
      },
      {
        id: 'event',
        label: 'Event starts',
        kind: 'data',
        match: (file) => named(file, /(webhook|listener|subscriber|handler|trigger)/i),
      },
    ]),
    'Atlas did not find clocks, queues, or loops that start work.',
  );
}

/** What lives on the device, what lives remotely, and how they meet. */
export function syncPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const summary =
    profile.capabilities?.includes('offline') ||
    profile.kind === 'mobile' ||
    profile.kind === 'pwa' ||
    profile.kind === 'desktop'
      ? 'What stays on the device, what stays remote, and how the two meet again.'
      : 'Local copies, remote sources, and the files that reconcile them.';
  return finish(
    'sync',
    'Sync',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'local',
        label: 'Local store',
        kind: 'data',
        match: (file) =>
          named(file, /(sqlite|indexeddb|localstorage|offline|cache|realm|hive)/i) ||
          importsNamed(file, /(sqlite|indexeddb|dexie|realm)/i),
      },
      {
        id: 'remote',
        label: 'Remote source',
        kind: 'api',
        match: (file) =>
          file.role === 'api' || named(file, /(remote|cloud|sync[-_]?api|replicat)/i),
      },
      {
        id: 'meet',
        label: 'Reconcile',
        kind: 'service',
        match: (file) => named(file, /(sync|conflict|merge|reconcile|outbox|inbox)/i),
      },
      {
        id: 'shell',
        label: 'Offline shell',
        kind: 'ui',
        match: (file) => named(file, /(service[-_]?worker|manifest\.webmanifest|workbox)/i),
      },
    ]),
    'Atlas did not find a local store or a sync path.',
  );
}

function deviceCopy(kind: AtlasProjectKind): string {
  if (kind === 'embedded' || kind === 'iot' || kind === 'robotics' || kind === 'industrial') {
    return 'Sensors, radios, actuators, and the board files that talk to them.';
  }
  if (
    kind === 'game' ||
    kind === 'unity' ||
    kind === 'godot' ||
    kind === 'unreal' ||
    kind === 'xr'
  ) {
    return 'Input, scenes, cameras, and the devices a player or headset uses.';
  }
  if (kind === 'mobile' || kind === 'desktop') {
    return 'Screens, permissions, sensors, and the native shell around them.';
  }
  return 'Screens, sensors, radios, and other devices this project talks to.';
}

/** The physical or native devices around the software. */
export function devicePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  return finish(
    'device',
    'Device',
    deviceCopy(profile.kind),
    files,
    edges,
    take(files, [
      {
        id: 'screen',
        label: 'Screens',
        kind: 'ui',
        match: (file) =>
          ['route', 'ui', 'component', 'layout'].includes(file.role) ||
          named(file, /(screen|page|window|scene|view)/i),
      },
      {
        id: 'sense',
        label: 'Sensors and input',
        kind: 'data',
        match: (file) => named(file, /(sensor|camera|mic|gps|imu|input|gamepad|touch|hid)/i),
      },
      {
        id: 'radio',
        label: 'Radios and buses',
        kind: 'infra',
        match: (file) => named(file, /(ble|bluetooth|wifi|usb|serial|can|mqtt|gpio)/i),
      },
      {
        id: 'act',
        label: 'Actuators and output',
        kind: 'api',
        match: (file) => named(file, /(motor|actuator|servo|relay|haptic|speaker|display)/i),
      },
      {
        id: 'shell',
        label: 'Native shell',
        kind: 'tooling',
        match: (file) =>
          named(file, /(androidmanifest|info\.plist|project\.godot|\.uproject|main\.dart)/i) ||
          ['.ino', '.unity'].includes(file.ext),
      },
    ]),
    'Atlas did not find screens, sensors, or device files.',
  );
}

/** Where value moves: prices, payments, ledgers, wallets, and refunds. */
export function moneyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  return finish(
    'money',
    'Money',
    'Where value moves: prices, checkout, payments, ledgers, wallets, refunds, and tax.',
    files,
    edges,
    take(files, [
      {
        id: 'price',
        label: 'Prices and catalog',
        kind: 'data',
        match: (file) => named(file, /(price|catalog|sku|product|plan|tariff)/i),
      },
      {
        id: 'pay',
        label: 'Checkout and payment',
        kind: 'api',
        match: (file) =>
          named(file, /(checkout|payment|charge|tender|invoice)/i) ||
          importsNamed(file, /(stripe|paypal|braintree|square)/i),
      },
      {
        id: 'books',
        label: 'Ledger and wallet',
        kind: 'security',
        match: (file) => named(file, /(ledger|wallet|balance|account|journal|posting)/i),
      },
      {
        id: 'back',
        label: 'Refunds and tax',
        kind: 'service',
        match: (file) => named(file, /(refund|tax|vat|chargeback|credit[-_]?note)/i),
      },
    ]),
    'Atlas did not find prices, payments, or ledger files.',
  );
}

/** What can hurt a person, a device, or a regulated record. */
export function safetyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const summary =
    profile.kind === 'healthcare'
      ? 'What protects a patient: identity, dosage, access, and the records that must stay intact.'
      : profile.kind === 'robotics' || profile.kind === 'industrial' || profile.kind === 'embedded'
        ? 'What stops harm: limits, interlocks, watchdogs, and fail-safe paths.'
        : 'What can hurt a person, a device, or a record, and the files that try to prevent it.';
  return finish(
    'safety',
    'Safety',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'limit',
        label: 'Limits and interlocks',
        kind: 'security',
        match: (file) => named(file, /(limit|interlock|estop|e-stop|failsafe|watchdog|guard)/i),
      },
      {
        id: 'care',
        label: 'Care and dosage',
        kind: 'data',
        match: (file) => named(file, /(patient|dosage|dose|allerg|consent|chart)/i),
      },
      {
        id: 'alarm',
        label: 'Alarms',
        kind: 'api',
        match: (file) => named(file, /(alarm|alert|siren|fault|trip)/i),
      },
      {
        id: 'proof',
        label: 'Safety checks',
        kind: 'tooling',
        match: (file) => file.role === 'test' && named(file, /(safety|fail|limit|guard)/i),
      },
    ]),
    'Atlas did not find limits, alarms, or safety checks.',
  );
}

/** How the project learns whether a change worked. */
export function experimentPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const summary =
    profile.kind === 'ml' || profile.kind === 'eval' || profile.kind === 'research'
      ? 'Cases, scores, notebooks, and the runs that say whether the model or claim holds.'
      : 'How the project learns whether a change worked: evals, benchmarks, flags, and notebooks.';
  return finish(
    'experiment',
    'Experiment',
    summary,
    files,
    edges,
    take(files, [
      {
        id: 'case',
        label: 'Cases',
        kind: 'data',
        match: (file) => named(file, /(eval|fixture|golden|benchmark|scenario|case)/i),
      },
      {
        id: 'score',
        label: 'Scores',
        kind: 'api',
        match: (file) => named(file, /(score|metric|grade|judge|report)/i),
      },
      {
        id: 'flag',
        label: 'Flags and trials',
        kind: 'service',
        match: (file) => named(file, /(experiment|ab[-_]?test|flag|trial|variant)/i),
      },
      {
        id: 'note',
        label: 'Notebooks',
        kind: 'tooling',
        match: (file) => file.ext === '.ipynb' || named(file, /(notebook|analysis)/i),
      },
    ]),
    'Atlas did not find evals, benchmarks, or experiment files.',
  );
}
