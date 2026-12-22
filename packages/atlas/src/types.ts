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
  | 'ui'
  | 'api'
  | 'service'
  | 'data'
  | 'security'
  | 'ai'
  | 'tooling'
  | 'infra'
  | 'other';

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

export interface AtlasInsights {
  systems: AtlasSystemMap;
  runtimeFlows: AtlasRuntimeFlow[];
  safety: AtlasSafetyOverlay;
  hotspots: AtlasHotspotCandidate[];
  noiseCount: number;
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
