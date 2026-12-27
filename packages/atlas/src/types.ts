export interface AtlasInputFile {
  /** POSIX path relative to the project root, e.g. `src/pages/index.astro`. */
  path: string;
  /** UTF-8 text content. Omit for binary or oversized files. */
  content?: string | null;
  /** Size in bytes, when known. */
  size?: number;
}

export type AtlasRole =
  | 'route'
  | 'api'
  | 'layout'
  | 'template'
  | 'section'
  | 'block'
  | 'ui'
  | 'component'
  | 'content'
  | 'schema'
  | 'lib'
  | 'tokens'
  | 'style'
  | 'asset'
  | 'config'
  | 'script'
  | 'test'
  | 'doc'
  | 'ci'
  | 'data'
  | 'other';

/** `route` links an integration to a page it registers with `injectRoute()`; `http` links a client call to an API handler. */
export type AtlasEdgeKind = 'import' | 'asset' | 'route' | 'http';

export interface AtlasEdge {
  from: string;
  to: string;
  kind: AtlasEdgeKind;
}

/** Source-derived observations. A path is an explicit reference, not a code import. */
export interface AtlasObservation {
  label: string;
  text: string;
  line?: number;
  path?: string;
  reference?: 'recipe' | 'compose';
  /** Compose network keys, scoped to the declaring file. */
  networks?: string[];
  networkKey?: string;
}

export interface AtlasFile {
  path: string;
  name: string;
  dir: string;
  ext: string;
  lines: number;
  size: number;
  role: AtlasRole;
  cluster: string;
  route: string | null;
  /** File that registers this route through `injectRoute()`, when not routed by its file name. */
  routeVia: string | null;
  docsHref: string | null;
  exportsList: string[];
  imports: string[];
  dependents: string[];
  externalImports: string[];
  hasContent: boolean;
  summary: string;
  explanation: string;
  /** Optional for older snapshots. Never includes raw commands or environment values. */
  observations?: AtlasObservation[];
  deliveryRole?: 'recipe' | 'compose' | 'pipeline' | 'host' | 'infrastructure';
}

export interface AtlasFolder {
  path: string;
  name: string;
  parent: string | null;
  depth: number;
  fileCount: number;
  totalLines: number;
  dominantRole: AtlasRole;
  description: string | null;
  explanation: string;
}

export interface AtlasStackItem {
  id: string;
  name: string;
  category:
    | 'framework'
    | 'language'
    | 'ui'
    | 'content'
    | 'styling'
    | 'testing'
    | 'tooling'
    | 'hosting'
    | 'animation'
    | 'data'
    | 'auth';
  evidence: string;
}

export interface AtlasScript {
  name: string;
  command: string;
  explanation: string;
  /** Tool that runs the script. Missing on older snapshots, which were npm scripts. */
  runner?: 'npm' | 'composer' | 'cargo' | 'mix' | 'go' | 'flutter' | 'poetry';
}

export type AtlasDeploymentKind = 'host' | 'container' | 'pipeline' | 'infrastructure';

export interface AtlasDeploymentTarget {
  id: string;
  name: string;
  kind: AtlasDeploymentKind;
  summary: string;
  files: string[];
}

export interface AtlasDeployment {
  targets: AtlasDeploymentTarget[];
  /** Empty when the project has no hosting or deploy files. */
  plan: string;
}

export interface AtlasFlowStage {
  id: string;
  label: string;
  description: string;
  roles: AtlasRole[];
  files: string[];
}

export interface AtlasFlow {
  source: 'docs' | 'inferred';
  sourcePath: string | null;
  chain: string;
  stages: AtlasFlowStage[];
}

export interface AtlasMetrics {
  hotspots: Array<{ path: string; dependents: number }>;
  largest: Array<{ path: string; lines: number }>;
  orphans: string[];
  cycles: string[][];
  entryPoints: string[];
}

export interface AtlasStory {
  headline: string;
  summary: string;
  facts: string[];
  startHere: Array<{ path: string; reason: string }>;
  editGuide: Array<{ task: string; path: string; detail: string }>;
}

export interface AtlasRoleSummary {
  role: AtlasRole;
  label: string;
  count: number;
}

export type AtlasSystemKind =
  'ui' | 'api' | 'service' | 'data' | 'security' | 'ai' | 'tooling' | 'infra' | 'other';

export interface AtlasSystemNode {
  id: string;
  label: string;
  kind: AtlasSystemKind;
  files: string[];
  totalLines: number;
  entryPoints: string[];
}

export interface AtlasSystemEdge {
  from: string;
  to: string;
  count: number;
  kind: 'import' | 'http' | 'route';
}

export interface AtlasSystemMap {
  nodes: AtlasSystemNode[];
  edges: AtlasSystemEdge[];
}

export interface AtlasRuntimeFlowStep {
  id: string;
  label: string;
  subsystem: string;
  files: string[];
  safetyGated: boolean;
}

export interface AtlasRuntimeFlow {
  id: string;
  label: string;
  description: string;
  steps: AtlasRuntimeFlowStep[];
}

export type AtlasSafetyCategory = 'auth' | 'guard' | 'approval' | 'audit';

export interface AtlasSafetyGuard {
  path: string;
  category: AtlasSafetyCategory;
  dependents: number;
}

export interface AtlasSafetyOverlay {
  guards: AtlasSafetyGuard[];
  protectedPaths: string[];
  unprotectedEntries: string[];
}

export interface AtlasHotspotCandidate {
  path: string;
  lines: number;
  dependents: number;
  inCycle: boolean;
  score: number;
  reasons: string[];
}

export type AtlasProjectKind =
  | 'website'
  | 'web-app'
  | 'api'
  | 'mobile'
  | 'desktop'
  | 'library'
  | 'cli'
  | 'monorepo'
  | 'data'
  | 'infra'
  | 'game'
  | 'docs'
  | 'extension'
  | 'embedded'
  | 'plugin'
  | 'cms'
  | 'chain'
  | 'bot'
  | 'ml'
  | 'science'
  | 'robotics'
  | 'hardware'
  | 'commerce'
  | 'serverless'
  | 'streaming'
  | 'kernel'
  | 'compiler'
  | 'automation'
  | 'agent'
  | 'realtime'
  | 'media'
  | 'wasm'
  | 'operator'
  | 'simulation'
  | 'analytics'
  | 'search'
  | 'notebook'
  | 'design-system'
  | 'sdk'
  | 'iot'
  | 'graphics'
  | 'audio'
  | 'pcb'
  | 'action'
  | 'protocol'
  | 'proxy'
  | 'observability'
  | 'home'
  | 'cad'
  | 'nix'
  | 'workflow'
  | 'devtools'
  | 'static-site'
  | 'gis'
  | 'bio'
  | 'mlops'
  | 'mcp'
  | 'gitops'
  | 'database'
  | 'editor'
  | 'mod'
  | 'book'
  | 'payments'
  | 'identity'
  | 'course'
  | 'dataset'
  | 'industrial'
  | 'microservices'
  | 'etl'
  | 'queue'
  | 'rag'
  | 'eval'
  | 'crawler'
  | 'dashboard'
  | 'ledger'
  | 'healthcare'
  | 'xr'
  | 'vision'
  | 'speech'
  | 'pwa'
  | 'lsp'
  | 'linter'
  | 'serving'
  | 'dataapp'
  | 'research'
  | 'chat'
  | 'webrtc'
  | 'gpu'
  | 'hpc'
  | 'crm'
  | 'pos'
  | 'logistics'
  | 'privacy'
  | 'sre'
  | 'marketplace'
  | 'social'
  | 'email'
  | 'notify'
  | 'lms'
  | 'unity'
  | 'godot'
  | 'unreal'
  | 'ansible'
  | 'helm'
  | 'wallet'
  | 'recommend'
  | 'ads'
  | 'booking'
  | 'insurance'
  | 'interpreter'
  | 'terraform'
  | 'kubernetes'
  | 'shopify'
  | 'laravel'
  | 'rails'
  | 'django'
  | 'mixed';

/** How the outside world reaches the project. */
export type AtlasEntryStyle = 'ui' | 'http' | 'cli' | 'events' | 'files' | 'device';

export interface AtlasProjectProfile {
  kind: AtlasProjectKind;
  label: string;
  summary: string;
  /** Short signals that led to this reading, such as "FastAPI" or "12 Terraform files". */
  signals: string[];
  /** Other strong readings, such as a monorepo that is also an API and a web app. */
  facets?: AtlasProjectKind[];
  /** Entry styles Atlas found, used to choose which perspectives to show. */
  entries?: AtlasEntryStyle[];
  confidence?: 'high' | 'medium' | 'low';
  /** What the files actually contain, independent of the primary kind. */
  capabilities?: AtlasCapability[];
}

export type AtlasCapability =
  | 'ui'
  | 'http'
  | 'cli'
  | 'jobs'
  | 'data'
  | 'auth'
  | 'polyglot'
  | 'generated'
  | 'migrations'
  | 'models'
  | 'hardware'
  | 'contracts'
  | 'secrets'
  | 'examples'
  | 'privacy'
  | 'events'
  | 'cache'
  | 'flags'
  | 'i18n'
  | 'quality'
  | 'human'
  | 'offline'
  | 'gpu'
  | 'tenancy'
  | 'money'
  | 'compliance'
  | 'integrations'
  | 'schedule';

export type AtlasPerspectiveId =
  | 'shape'
  | 'systems'
  | 'surface'
  | 'journey'
  | 'contracts'
  | 'boundaries'
  | 'gravity'
  | 'data'
  | 'risk'
  | 'proof'
  | 'ship'
  | 'start'
  | 'outside'
  | 'impact'
  | 'gaps'
  | 'languages'
  | 'orphans'
  | 'brief'
  | 'runtime'
  | 'state'
  | 'control'
  | 'failure'
  | 'local'
  | 'words'
  | 'seams'
  | 'plan'
  | 'trust'
  | 'observe'
  | 'concurrency'
  | 'build'
  | 'time'
  | 'cost'
  | 'unknown'
  | 'actors'
  | 'environments'
  | 'dependencies'
  | 'questions'
  | 'handoffs'
  | 'generated'
  | 'lifecycle'
  | 'permissions'
  | 'lineage'
  | 'recovery'
  | 'hotpath'
  | 'secrets'
  | 'ownership'
  | 'supply'
  | 'examples'
  | 'purpose'
  | 'change'
  | 'coupling'
  | 'privacy'
  | 'quality'
  | 'runbook'
  | 'events'
  | 'layering'
  | 'tension'
  | 'config'
  | 'human'
  | 'compat'
  | 'outcome'
  | 'interfaces'
  | 'assumptions'
  | 'decisions'
  | 'topology'
  | 'invariants'
  | 'performance'
  | 'evolution'
  | 'workshop'
  | 'locale'
  | 'tenancy'
  | 'compliance'
  | 'feedback'
  | 'promise'
  | 'firstrun'
  | 'integrations'
  | 'release'
  | 'schedule'
  | 'sync'
  | 'device'
  | 'money'
  | 'safety'
  | 'experiment';

export interface AtlasPerspectiveNode {
  id: string;
  label: string;
  kind: string;
  files: string[];
  /** Relative size in the view: lines, dependents, or file count. */
  weight: number;
  detail: string;
}

export interface AtlasPerspectiveEdge {
  from: string;
  to: string;
  count: number;
}

/** One way of looking at the project. Labels follow the project kind. */
export interface AtlasPerspective {
  id: AtlasPerspectiveId;
  label: string;
  summary: string;
  nodes: AtlasPerspectiveNode[];
  edges: AtlasPerspectiveEdge[];
}

export interface AtlasInsights {
  systems: AtlasSystemMap;
  runtimeFlows: AtlasRuntimeFlow[];
  safety: AtlasSafetyOverlay;
  hotspots: AtlasHotspotCandidate[];
  noiseCount: number;
  /** Present on analyses from this version. Older snapshots derive it on open. */
  profile?: AtlasProjectProfile;
  /** Present on analyses from this version. Older snapshots derive it on open. */
  perspectives?: AtlasPerspective[];
}

export interface AtlasManifest {
  schemaVersion: 1;
  generatedAt: string;
  projectName: string;
  totalFiles: number;
  totalEdges: number;
  totalLines: number;
  skippedCount: number;
  languages: Array<{ ext: string; count: number }>;
  stack: AtlasStackItem[];
  scripts: AtlasScript[];
  roles: AtlasRoleSummary[];
  files: AtlasFile[];
  folders: AtlasFolder[];
  edges: AtlasEdge[];
  metrics: AtlasMetrics;
  flow: AtlasFlow;
  story: AtlasStory;
  /** Present on analyses from this version. Older snapshots omit it. */
  deployment?: AtlasDeployment;
  /** Present on analyses from this version. Older snapshots can derive it on the fly. */
  insights?: AtlasInsights;
}

export interface AnalyzeOptions {
  projectName?: string;
  /** Returns a documentation URL for a file, e.g. a component docs page. */
  docsHref?: (path: string) => string | null;
  /** Override the generation timestamp (useful for deterministic tests). */
  now?: Date;
  /** Keep caches, backups, logs, and generated runtime outputs instead of skipping them. */
  includeNoise?: boolean;
}
