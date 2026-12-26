import {
  recommendedPerspectives,
  type AtlasManifest,
  type AtlasPerspectiveId,
} from '@agency/atlas';
import type { AtlasView } from './store';

export const VIEWS: Array<{ id: AtlasView; label: string; hint: string; icon: string }> = [
  { id: 'galaxy', label: 'Galaxy', hint: 'Every file as a star, wired by imports', icon: '✶' },
  { id: 'tree', label: 'Tree', hint: 'The folder hierarchy as a 3D tree', icon: '▤' },
  { id: 'flow', label: 'Flow', hint: 'How data moves through the layers', icon: '▥' },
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
];

export const MOBILE_MAP_VIEWS = VIEWS.filter((v) => v.id !== 'tree');

const MAP_VIEWS = new Set<AtlasView>(['galaxy', 'tree', 'flow']);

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
