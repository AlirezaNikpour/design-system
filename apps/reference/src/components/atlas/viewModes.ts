import {
  recommendedPerspectives,
  type AtlasManifest,
  type AtlasPerspectiveId,
} from '@agency/atlas';
import type { AtlasView } from './store';

export const VIEWS: Array<{ id: AtlasView; label: string; hint: string; icon: string }> = [
  {
    id: 'galaxy',
    label: 'Galaxy',
    hint: 'Every file as a bead. Color is the job it does. Lines are imports.',
    icon: '✶',
  },
  {
    id: 'tree',
    label: 'Tree',
    hint: 'Folders and files in the same shape as the project tree.',
    icon: '▤',
  },
  {
    id: 'flow',
    label: 'Flow',
    hint: 'Read left to right. Each column is one layer of the project.',
    icon: '▥',
  },
  {
    id: 'shape',
    label: 'Shape',
    hint: 'What this project is made of',
    icon: '⬡',
  },
  {
    id: 'systems',
    label: 'Systems',
    hint: 'The parts of the project and how they connect',
    icon: '◉',
  },
  {
    id: 'surface',
    label: 'Surface',
    hint: 'Where people, clients, or other packages first reach the project',
    icon: '▣',
  },
  {
    id: 'journey',
    label: 'Journey',
    hint: 'How work moves from an entry, through logic, to data and checks',
    icon: '⇢',
  },
  {
    id: 'contracts',
    label: 'Contracts',
    hint: 'Handlers, pages, schemas, and exports other code depends on',
    icon: '◇',
  },
  {
    id: 'boundaries',
    label: 'Boundaries',
    hint: 'Packages and folders, and the imports that cross them',
    icon: '▢',
  },
  {
    id: 'gravity',
    label: 'Gravity',
    hint: 'What the rest of the project leans on',
    icon: '◎',
  },
  { id: 'data', label: 'Data', hint: 'Schemas, models, notebooks, and structured data', icon: '▦' },
  {
    id: 'risk',
    label: 'Risk',
    hint: 'Hotspots, cycles, and entry files without a guard import',
    icon: '△',
  },
  {
    id: 'proof',
    label: 'Proof',
    hint: 'Tests, and the parts they do not obviously reach',
    icon: '✓',
  },
  { id: 'ship', label: 'Ship', hint: 'Build, CI, and deploy files', icon: '⇧' },
  {
    id: 'start',
    label: 'Start',
    hint: 'A reading order for someone new to the project',
    icon: '▸',
  },
  {
    id: 'outside',
    label: 'Outside',
    hint: 'Network, storage, jobs, hosts, secrets, and packages',
    icon: '◎',
  },
  {
    id: 'impact',
    label: 'Impact',
    hint: 'How far a change walks through imports',
    icon: '◉',
  },
  {
    id: 'gaps',
    label: 'Gaps',
    hint: 'What this kind of project usually has, and what is missing',
    icon: '◌',
  },
  {
    id: 'languages',
    label: 'Languages',
    hint: 'Languages in the project and the files that join them',
    icon: '☰',
  },
  {
    id: 'orphans',
    label: 'Loose files',
    hint: 'Files nothing imports and that are not an entry',
    icon: '·',
  },
  {
    id: 'brief',
    label: 'Brief',
    hint: 'What this project is, where to start, and what a change hits',
    icon: '◎',
  },
  {
    id: 'runtime',
    label: 'Runtime',
    hint: 'Startup, the live path, background work, and cleanup',
    icon: '▸',
  },
  {
    id: 'state',
    label: 'State',
    hint: 'Where the project keeps memory, saved data, and files',
    icon: '▦',
  },
  {
    id: 'control',
    label: 'Control',
    hint: 'Config, environment, flags, and permission',
    icon: '◇',
  },
  {
    id: 'failure',
    label: 'Failure',
    hint: 'Error paths, retries, and guards',
    icon: '△',
  },
  {
    id: 'local',
    label: 'Local',
    hint: 'How to run and check this project on a machine',
    icon: '⇧',
  },
  {
    id: 'words',
    label: 'Words',
    hint: 'The names this project uses across folders and exports',
    icon: '☰',
  },
  {
    id: 'seams',
    label: 'Seams',
    hint: 'Cycles, shortcuts, and imports that cross a boundary',
    icon: '▢',
  },
  {
    id: 'plan',
    label: 'Plan',
    hint: 'What to read, change, prove, guard, and ship next',
    icon: '▸',
  },
  {
    id: 'trust',
    label: 'Trust',
    hint: 'Untrusted input, secrets, network, writes, and execution',
    icon: '△',
  },
  {
    id: 'observe',
    label: 'Observe',
    hint: 'Logs, metrics, traces, health, and alerts',
    icon: '◎',
  },
  {
    id: 'concurrency',
    label: 'Concurrency',
    hint: 'Workers, locks, queues, and async boundaries',
    icon: '⇢',
  },
  {
    id: 'build',
    label: 'Build',
    hint: 'Compile, generate, package, and the scripts that do it',
    icon: '⇧',
  },
  {
    id: 'time',
    label: 'Time',
    hint: 'Schedules, timeouts, caches, and rate limits',
    icon: '▸',
  },
  {
    id: 'cost',
    label: 'Cost',
    hint: 'Cloud, models, paid APIs, and stored data',
    icon: '▦',
  },
  {
    id: 'unknown',
    label: 'Unknown',
    hint: 'Files Atlas could not read or classify',
    icon: '◌',
  },
  {
    id: 'actors',
    label: 'Actors',
    hint: 'People, services, devices, jobs, and packages that reach this project',
    icon: '◎',
  },
  {
    id: 'environments',
    label: 'Environments',
    hint: 'Local, CI, preview, production, and shared config',
    icon: '⇧',
  },
  {
    id: 'dependencies',
    label: 'Dependencies',
    hint: 'Outside packages grouped by the job they do',
    icon: '▢',
  },
  {
    id: 'questions',
    label: 'Questions',
    hint: 'What the files cannot tell a planner',
    icon: '◌',
  },
  {
    id: 'handoffs',
    label: 'Handoffs',
    hint: 'Where one language, runtime, or process hands work to another',
    icon: '⇢',
  },
  {
    id: 'generated',
    label: 'Generated',
    hint: 'Handwritten source versus generated or machine-written files',
    icon: '⇧',
  },
  {
    id: 'lifecycle',
    label: 'Lifecycle',
    hint: 'Create, read, update, delete, and archive',
    icon: '▸',
  },
  {
    id: 'permissions',
    label: 'Permissions',
    hint: 'Who may act, and the files that decide it',
    icon: '△',
  },
  {
    id: 'lineage',
    label: 'Lineage',
    hint: 'Where data enters, how it changes, and where it lands',
    icon: '▦',
  },
  {
    id: 'recovery',
    label: 'Recovery',
    hint: 'Migrations, backups, rollbacks, and replay',
    icon: '◎',
  },
  {
    id: 'hotpath',
    label: 'Hot path',
    hint: 'The live request, frame, or command versus setup and background work',
    icon: '▸',
  },
  {
    id: 'secrets',
    label: 'Secrets',
    hint: 'Where credentials enter, and which files read them',
    icon: '△',
  },
  {
    id: 'ownership',
    label: 'Ownership',
    hint: 'Packages, apps, and the files that say who owns them',
    icon: '▢',
  },
  {
    id: 'supply',
    label: 'Supply',
    hint: 'Lockfiles, vendored code, and files that call outside packages',
    icon: '⇧',
  },
  {
    id: 'examples',
    label: 'Examples',
    hint: 'Examples, stories, fixtures, and guides that teach the project',
    icon: '▸',
  },
  {
    id: 'purpose',
    label: 'Purpose',
    hint: 'What job this project claims to do',
    icon: '◎',
  },
  {
    id: 'change',
    label: 'Change',
    hint: 'What is load-bearing, and what is safer to edit',
    icon: '▸',
  },
  {
    id: 'coupling',
    label: 'Coupling',
    hint: 'Hubs and imports that bind many parts together',
    icon: '◉',
  },
  {
    id: 'privacy',
    label: 'Privacy',
    hint: 'Personal data, tracking, and consent',
    icon: '△',
  },
  {
    id: 'quality',
    label: 'Quality',
    hint: 'Tests, types, lint, and CI',
    icon: '✓',
  },
  {
    id: 'runbook',
    label: 'Runbook',
    hint: 'Health, logs, deploy, and backup',
    icon: '⇧',
  },
  {
    id: 'events',
    label: 'Events',
    hint: 'Messages, topics, webhooks, and handlers',
    icon: '⇢',
  },
  {
    id: 'layering',
    label: 'Layering',
    hint: 'Presentation, application, domain, data, and infrastructure',
    icon: '⬡',
  },
  {
    id: 'tension',
    label: 'Tension',
    hint: 'Where docs, tests, entries, and source do not line up',
    icon: '◌',
  },
  {
    id: 'config',
    label: 'Config',
    hint: 'Environment, settings, flags, and cache',
    icon: '◇',
  },
  {
    id: 'human',
    label: 'Human',
    hint: 'Approvals, admin actions, and other steps a person must take',
    icon: '◎',
  },
  {
    id: 'compat',
    label: 'Compat',
    hint: 'Versions, deprecations, and the public surface',
    icon: '▢',
  },
  {
    id: 'outcome',
    label: 'Outcome',
    hint: 'What this project produces, from input to result',
    icon: '⇢',
  },
  {
    id: 'interfaces',
    label: 'Interfaces',
    hint: 'Every door in and out of the project',
    icon: '▣',
  },
  {
    id: 'assumptions',
    label: 'Assumptions',
    hint: 'Environment, secrets, hosts, packages, and hardware it expects',
    icon: '△',
  },
  {
    id: 'decisions',
    label: 'Decisions',
    hint: 'Language, framework, store, look, and ship choices',
    icon: '◇',
  },
  {
    id: 'topology',
    label: 'Topology',
    hint: 'Processes, services, workers, browsers, and devices',
    icon: '◉',
  },
  {
    id: 'invariants',
    label: 'Invariants',
    hint: 'Types, schemas, validation, and rules that must stay true',
    icon: '◇',
  },
  {
    id: 'performance',
    label: 'Performance',
    hint: 'Caches, indexes, batches, hot loops, and device work',
    icon: '▸',
  },
  {
    id: 'evolution',
    label: 'Evolution',
    hint: 'Migrations, flags, deprecations, and version notes',
    icon: '⇢',
  },
  {
    id: 'workshop',
    label: 'Workshop',
    hint: 'Scripts, generators, formatters, and local setup',
    icon: '⇧',
  },
  {
    id: 'locale',
    label: 'Locale',
    hint: 'Languages, regions, timezones, and currency',
    icon: '☰',
  },
  {
    id: 'tenancy',
    label: 'Tenancy',
    hint: 'How customers, orgs, and workspaces stay apart',
    icon: '▢',
  },
  {
    id: 'compliance',
    label: 'Compliance',
    hint: 'Licenses, audit logs, retention, and policy',
    icon: '△',
  },
  {
    id: 'feedback',
    label: 'Feedback',
    hint: 'Waiting, empty, error, and success states',
    icon: '◎',
  },
  {
    id: 'promise',
    label: 'Promise',
    hint: 'What the project claims, and the surface that delivers it',
    icon: '◇',
  },
  {
    id: 'firstrun',
    label: 'First run',
    hint: 'Install, start, and the check that the project runs',
    icon: '▸',
  },
  {
    id: 'integrations',
    label: 'Integrations',
    hint: 'Outside services this project calls while it runs',
    icon: '◎',
  },
  {
    id: 'release',
    label: 'Release',
    hint: 'How a change becomes a version other people can take',
    icon: '⇧',
  },
  {
    id: 'schedule',
    label: 'Schedule',
    hint: 'Clocks, queues, frames, and work that starts without a click',
    icon: '⇢',
  },
  {
    id: 'sync',
    label: 'Sync',
    hint: 'What stays local, what stays remote, and how they meet',
    icon: '▦',
  },
  {
    id: 'device',
    label: 'Device',
    hint: 'Screens, sensors, radios, and the native shell',
    icon: '▣',
  },
  {
    id: 'money',
    label: 'Money',
    hint: 'Prices, payments, ledgers, wallets, refunds, and tax',
    icon: '◎',
  },
  {
    id: 'safety',
    label: 'Safety',
    hint: 'What can hurt a person, a device, or a regulated record',
    icon: '△',
  },
  {
    id: 'experiment',
    label: 'Experiment',
    hint: 'Evals, benchmarks, flags, and notebooks that judge a change',
    icon: '✓',
  },
];

export const MOBILE_MAP_VIEWS = VIEWS.filter((v) => v.id !== 'tree');

const MAP_VIEWS = new Set<AtlasView>(['galaxy', 'tree', 'flow']);

export const VIEW_FAMILY: Partial<Record<AtlasView, string>> = {
  galaxy: 'Maps',
  tree: 'Maps',
  flow: 'Maps',
  purpose: 'Understand',
  promise: 'Understand',
  brief: 'Understand',
  start: 'Understand',
  shape: 'Understand',
  systems: 'Understand',
  layering: 'Understand',
  decisions: 'Understand',
  words: 'Understand',
  languages: 'Understand',
  outcome: 'Flow',
  journey: 'Flow',
  runtime: 'Flow',
  hotpath: 'Flow',
  events: 'Flow',
  lineage: 'Flow',
  handoffs: 'Flow',
  lifecycle: 'Flow',
  performance: 'Flow',
  feedback: 'Flow',
  schedule: 'Flow',
  sync: 'Flow',
  change: 'Change',
  impact: 'Change',
  coupling: 'Change',
  gravity: 'Change',
  seams: 'Change',
  boundaries: 'Change',
  ownership: 'Change',
  evolution: 'Change',
  release: 'Change',
  proof: 'Prove',
  quality: 'Prove',
  tension: 'Prove',
  gaps: 'Prove',
  questions: 'Prove',
  unknown: 'Prove',
  examples: 'Prove',
  invariants: 'Prove',
  experiment: 'Prove',
  local: 'Operate',
  ship: 'Operate',
  environments: 'Operate',
  runbook: 'Operate',
  observe: 'Operate',
  recovery: 'Operate',
  build: 'Operate',
  config: 'Operate',
  topology: 'Operate',
  workshop: 'Operate',
  firstrun: 'Operate',
  trust: 'Guard',
  secrets: 'Guard',
  permissions: 'Guard',
  privacy: 'Guard',
  risk: 'Guard',
  failure: 'Guard',
  human: 'Guard',
  assumptions: 'Guard',
  tenancy: 'Guard',
  compliance: 'Guard',
  safety: 'Guard',
  money: 'Guard',
  surface: 'Reach',
  interfaces: 'Reach',
  outside: 'Reach',
  actors: 'Reach',
  contracts: 'Reach',
  dependencies: 'Reach',
  supply: 'Reach',
  compat: 'Reach',
  locale: 'Reach',
  integrations: 'Reach',
  device: 'Reach',
  plan: 'Plan',
  cost: 'Plan',
  time: 'Plan',
  state: 'Plan',
  data: 'Plan',
  control: 'Plan',
  concurrency: 'Plan',
  generated: 'Plan',
  orphans: 'Plan',
};

export type ViewTabItem =
  | { type: 'family'; id: string; label: string }
  | {
      type: 'view';
      id: AtlasView;
      label: string;
      hint: string;
      icon: string;
    };

/** Map views first, then the lenses this project kind should open with. */
export function orderedViews(
  views: Array<{ id: AtlasView; label: string; hint: string; icon: string }>,
  manifest: AtlasManifest | null,
) {
  if (!manifest?.insights?.profile) return views;
  const available = new Set(manifest.insights.perspectives?.map((item) => item.id) ?? []);
  const recommended = recommendedPerspectives(manifest.insights.profile).filter((id) =>
    available.has(id),
  );
  const rank = new Map(recommended.map((id, index) => [id, index]));
  return [...views].sort((a, b) => {
    const aMap = MAP_VIEWS.has(a.id);
    const bMap = MAP_VIEWS.has(b.id);
    if (aMap || bMap) return views.indexOf(a) - views.indexOf(b);
    const aRank = rank.get(a.id as (typeof recommended)[number]);
    const bRank = rank.get(b.id as (typeof recommended)[number]);
    if (aRank !== undefined || bRank !== undefined) {
      return (aRank ?? 99) - (bRank ?? 99);
    }
    return views.indexOf(a) - views.indexOf(b);
  });
}

/** Map views and the lenses this project should open with. The rest sit behind More. */
export function primaryViews(
  views: Array<{ id: AtlasView; label: string; hint: string; icon: string }>,
  manifest: AtlasManifest | null,
  current: AtlasView,
  showAll: boolean,
) {
  const ordered = orderedViews(views, manifest).filter(
    (view) =>
      view.id === 'galaxy' ||
      view.id === 'tree' ||
      view.id === 'flow' ||
      Boolean(manifest?.insights?.perspectives?.some((perspective) => perspective.id === view.id)),
  );
  if (showAll || !manifest?.insights?.profile) return ordered;
  const recommended = new Set(recommendedPerspectives(manifest.insights.profile));
  return ordered.filter(
    (view) =>
      view.id === 'galaxy' ||
      view.id === 'tree' ||
      view.id === 'flow' ||
      recommended.has(view.id as AtlasPerspectiveId) ||
      view.id === current,
  );
}

export const FAMILY_ORDER = [
  'Maps',
  'Understand',
  'Flow',
  'Reach',
  'Change',
  'Prove',
  'Operate',
  'Guard',
  'Plan',
] as const;

export type ViewFamily = (typeof FAMILY_ORDER)[number];

/** Plain names for the groups in the view catalog. */
export const FAMILY_META: Record<ViewFamily, { label: string; blurb: string }> = {
  Maps: { label: 'Maps', blurb: 'See the files themselves, and how they connect.' },
  Understand: { label: 'Understand', blurb: 'What this project is, and where to start reading.' },
  Flow: {
    label: 'How it works',
    blurb: 'How work moves from one part of the project to the next.',
  },
  Reach: { label: 'Ways in and out', blurb: 'What comes in, what goes out, and who uses it.' },
  Change: { label: 'Change', blurb: 'What a change touches, and what is safer to edit.' },
  Prove: { label: 'Checks', blurb: 'Tests, gaps, and questions the files leave open.' },
  Operate: { label: 'Run and ship', blurb: 'How to run, configure, and ship the project.' },
  Guard: { label: 'Safety', blurb: 'Secrets, permissions, and things that can go wrong.' },
  Plan: { label: 'Plan', blurb: 'Data, time, cost, and what to do next.' },
};

const MAP_GUIDE: Record<'galaxy' | 'tree' | 'flow', { what: string; steps: string[] }> = {
  galaxy: {
    what: 'Every file is a glass bead. Color is the job the file does. A line means one file imports another. Beads that sit together usually live in the same folder.',
    steps: [
      'Read the folder labels to see how the project is grouped.',
      'Click a bead to inspect that file, its imports, and what uses it.',
      'Open All views when you want a question answered, such as Purpose or Plan.',
    ],
  },
  tree: {
    what: 'This is the folder tree in 3D. Flat tokens are folders. Round beads are files. A line connects a folder to what it contains.',
    steps: [
      'Click a folder to open it and see the files inside.',
      'Use the file list if you already know the path.',
      'Switch to Galaxy to see imports between files.',
    ],
  },
  flow: {
    what: 'Read left to right. Each column is one layer. The name above a column is the layer. Lines between columns are real imports.',
    steps: [
      'Start at the first column and follow the lines to the right.',
      'Click a layer to see what it does and which files it holds.',
      'Use the layer chips below if a column is hard to pick in 3D.',
    ],
  },
};

const PERSPECTIVE_STEPS = [
  'Each platform is a group of files that belong together in this view.',
  'Click a group to focus it, then click a file to inspect it.',
  'Lines between platforms are imports between those groups.',
];

export type ViewDescription = {
  id: AtlasView;
  label: string;
  hint: string;
  icon: string;
  family: ViewFamily;
  familyLabel: string;
  what: string;
  steps: string[];
  summary: string | null;
};

export function familyOf(view: AtlasView): ViewFamily {
  const family = VIEW_FAMILY[view];
  return FAMILY_ORDER.includes(family as ViewFamily) ? (family as ViewFamily) : 'Plan';
}

export function describeView(view: AtlasView, manifest: AtlasManifest | null): ViewDescription {
  const meta = VIEWS.find((item) => item.id === view) ?? VIEWS[0]!;
  const perspective = manifest?.insights?.perspectives?.find((item) => item.id === view);
  const family = familyOf(view);
  const mapGuide = view === 'galaxy' || view === 'tree' || view === 'flow' ? MAP_GUIDE[view] : null;
  return {
    id: view,
    label: perspective?.label ?? meta.label,
    hint: meta.hint,
    icon: meta.icon,
    family,
    familyLabel: FAMILY_META[family].label,
    what: mapGuide?.what ?? meta.hint,
    steps: mapGuide?.steps ?? PERSPECTIVE_STEPS,
    summary: perspective?.summary ?? null,
  };
}

export function availableViews(
  views: Array<{ id: AtlasView; label: string; hint: string; icon: string }>,
  manifest: AtlasManifest | null,
  includeTree = true,
) {
  return views.filter((view) => {
    if (view.id === 'tree' && !includeTree) return false;
    if (view.id === 'galaxy' || view.id === 'tree' || view.id === 'flow') return true;
    return Boolean(manifest?.insights?.perspectives?.some((item) => item.id === view.id));
  });
}

/** Views grouped by the question they answer, for the catalog. */
export function viewCatalog(
  views: Array<{ id: AtlasView; label: string; hint: string; icon: string }>,
  manifest: AtlasManifest | null,
  includeTree = true,
) {
  const available = availableViews(views, manifest, includeTree);
  return FAMILY_ORDER.map((family) => ({
    family,
    label: FAMILY_META[family].label,
    blurb: FAMILY_META[family].blurb,
    views: available
      .filter((view) => familyOf(view.id) === family)
      .map((view) => describeView(view.id, manifest)),
  })).filter((group) => group.views.length > 0);
}

/** A short path for someone opening the map for the first time. */
export function startHereViews(manifest: AtlasManifest | null, includeTree = true): AtlasView[] {
  const recommended = manifest?.insights?.profile
    ? recommendedPerspectives(manifest.insights.profile)
    : [];
  const available = new Set(manifest?.insights?.perspectives?.map((item) => item.id) ?? []);
  const firstQuestion = recommended.find((id) => available.has(id));
  const path: AtlasView[] = ['galaxy'];
  if (firstQuestion) path.push(firstQuestion);
  path.push('flow');
  if (includeTree) path.push('tree');
  return path;
}

/** Tabs for the strip. When every view is open, insert a family label before each group. */
export function viewTabs(
  views: Array<{ id: AtlasView; label: string; hint: string; icon: string }>,
  manifest: AtlasManifest | null,
  current: AtlasView,
  showAll: boolean,
): ViewTabItem[] {
  const primary = primaryViews(views, manifest, current, showAll);
  if (!showAll) {
    return primary.map((view) => ({ type: 'view', ...view }));
  }
  const grouped = [...primary].sort((a, b) => {
    const aFamily = FAMILY_ORDER.indexOf(familyOf(a.id));
    const bFamily = FAMILY_ORDER.indexOf(familyOf(b.id));
    if (aFamily !== bFamily) return aFamily - bFamily;
    return primary.indexOf(a) - primary.indexOf(b);
  });
  const tabs: ViewTabItem[] = [];
  let lastFamily: ViewFamily | '' = '';
  for (const view of grouped) {
    const family = familyOf(view.id);
    if (family !== lastFamily) {
      tabs.push({ type: 'family', id: `family-${family}`, label: FAMILY_META[family].label });
      lastFamily = family;
    }
    tabs.push({ type: 'view', ...view });
  }
  return tabs;
}
