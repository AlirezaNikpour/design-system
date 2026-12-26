import {
  deriveInsights,
  filterCleanManifest,
  tuneStoryForProfile,
  type AtlasFile,
  type AtlasFolder,
  type AtlasManifest,
} from '@agency/atlas';
import { create } from 'zustand';
import type { GithubProjectMeta } from '../../lib/atlas/types';

export type AtlasView =
  | 'galaxy'
  | 'tree'
  | 'flow'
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

export const PERSPECTIVE_VIEWS: AtlasView[] = [
  'shape',
  'systems',
  'surface',
  'journey',
  'contracts',
  'boundaries',
  'gravity',
  'data',
  'risk',
  'proof',
  'ship',
  'start',
  'outside',
  'impact',
  'gaps',
  'languages',
  'orphans',
  'brief',
  'runtime',
  'state',
  'control',
  'failure',
  'local',
  'words',
  'seams',
  'plan',
  'trust',
  'observe',
  'concurrency',
  'build',
  'time',
  'cost',
  'unknown',
  'actors',
  'environments',
  'dependencies',
  'questions',
  'handoffs',
  'generated',
  'lifecycle',
  'permissions',
  'lineage',
  'recovery',
  'hotpath',
  'secrets',
  'ownership',
  'supply',
  'examples',
  'purpose',
  'change',
  'coupling',
  'privacy',
  'quality',
  'runbook',
  'events',
  'layering',
  'tension',
  'config',
  'human',
  'compat',
  'outcome',
  'interfaces',
  'assumptions',
  'decisions',
  'topology',
  'invariants',
  'performance',
  'evolution',
  'workshop',
  'locale',
  'tenancy',
  'compliance',
  'feedback',
  'promise',
  'firstrun',
  'integrations',
  'release',
  'schedule',
  'sync',
  'device',
  'money',
  'safety',
  'experiment',
];

export function isPerspectiveView(view: AtlasView): boolean {
  return PERSPECTIVE_VIEWS.includes(view);
}
export type AtlasOrigin = 'demo' | 'drop' | 'snapshot' | 'cache' | 'github';

export type ShareTarget = {
  id: string;
  fullName: string;
};
export type SidePanel = 'inspector' | 'story' | 'ask';
export type TreeDensity = 'compact' | 'files';
export type TreeMapMode = '3d' | '2d';
export type MobilePane = 'map' | 'files' | 'details';
export type MobileAsideSnap = 'collapsed' | 'expanded';
export type LoadPhase = 'idle' | 'loading' | 'reading' | 'analyzing' | 'layout' | 'ready' | 'error';

export interface LoadStatus {
  phase: LoadPhase;
  message: string;
  /** 0..1 when measurable */
  progress: number | null;
}

export interface AtlasIndex {
  files: Map<string, AtlasFile>;
  folders: Map<string, AtlasFolder>;
  /** Folder path (`.` is the root) → direct child folders and files, sorted by name. */
  children: Map<string, { folders: string[]; files: string[] }>;
  /** Position of each file in `manifest.files` (matches the layout buffer). */
  order: Map<string, number>;
}

export function buildIndex(manifest: AtlasManifest): AtlasIndex {
  const files = new Map(manifest.files.map((file) => [file.path, file]));
  const folders = new Map(manifest.folders.map((folder) => [folder.path, folder]));
  const children = new Map<string, { folders: string[]; files: string[] }>();
  const slot = (path: string) => {
    let entry = children.get(path);
    if (!entry) {
      entry = { folders: [], files: [] };
      children.set(path, entry);
    }
    return entry;
  };
  for (const folder of manifest.folders) {
    slot(folder.path);
    if (folder.parent !== null) slot(folder.parent).folders.push(folder.path);
  }
  for (const file of manifest.files) slot(file.dir || '.').files.push(file.path);
  const byName = (a: string, b: string) => a.localeCompare(b);
  for (const entry of children.values()) {
    entry.folders.sort(byName);
    entry.files.sort(byName);
  }
  return {
    files,
    folders,
    children,
    order: new Map(manifest.files.map((file, i) => [file.path, i])),
  };
}

/** Folder paths from the root down to (not including) `path`. */
export function ancestorFolders(path: string): string[] {
  const parts = path.split('/');
  const out = ['.'];
  for (let i = 1; i < parts.length; i += 1) out.push(parts.slice(0, i).join('/'));
  return out;
}

export interface FocusTarget {
  position: [number, number, number];
  distance: number;
  /** Bumps on every request so re-selecting the same node flies again. */
  nonce: number;
}

interface AtlasState {
  manifest: AtlasManifest | null;
  /** The project as loaded, before noise files are hidden. */
  rawManifest: AtlasManifest | null;
  hideNoise: boolean;
  index: AtlasIndex | null;
  origin: AtlasOrigin | null;
  /** Packed xyz galaxy layout in `manifest.files` order. */
  positions: Float32Array | null;
  /** Source text for dropped projects (never leaves the device unless sent to AI). */
  sources: Record<string, string> | null;
  /** GitHub project this map came from, when the user picked a repository. */
  githubProject: GithubProjectMeta | null;
  /** Project whose access grants are being edited. */
  shareTarget: ShareTarget | null;
  /** Where to lazily fetch sources from (demo snapshot). */
  sourcesUrl: string | null;
  view: AtlasView;
  panel: SidePanel;
  selected: string | null;
  hovered: string | null;
  /** Perspective group highlighted by a guide chip, or null when none is chosen. */
  focusGroup: string | null;
  expanded: Set<string>;
  query: string;
  status: LoadStatus;
  loaderOpen: boolean;
  aiSettingsOpen: boolean;
  focus: FocusTarget | null;
  /** Flow view: index of the layer being explained, or null for the whole pipeline. */
  flowStep: number | null;
  /** Flow view: id of the active inferred runtime flow, or null for the classic layer pipeline. */
  activeRuntimeFlowId: string | null;
  /** Folders only vs folders + file halos in the 3D tree. */
  treeDensity: TreeDensity;
  /** 3D branches or flat icicle map in the tree view. */
  treeMap: TreeMapMode;
  /** Which region fills the screen on narrow viewports. */
  mobilePane: MobilePane;
  /** Accordion snap for Files / Details sheets on mobile. */
  mobileAsideSnap: Record<'files' | 'details', MobileAsideSnap>;
  /** Collapsible left/right rails on desktop when the stage needs more room. */
  desktopAside: Record<'left' | 'right', MobileAsideSnap>;
  /** Pulse Details in the dock when the user picked something on Map without opening Details. */
  mobileDetailGlow: boolean;

  setProject: (input: {
    manifest: AtlasManifest;
    origin: AtlasOrigin;
    positions: Float32Array | null;
    sources: Record<string, string> | null;
    sourcesUrl?: string | null;
    githubProject?: GithubProjectMeta | null;
  }) => void;
  setShareTarget: (target: ShareTarget | null) => void;
  setPositions: (positions: Float32Array) => void;
  setSources: (sources: Record<string, string>) => void;
  setView: (view: AtlasView) => void;
  setFlowStep: (step: number | null) => void;
  setActiveRuntimeFlowId: (id: string | null) => void;
  setHideNoise: (hide: boolean) => void;
  setTreeDensity: (density: TreeDensity) => void;
  setTreeMap: (mode: TreeMapMode) => void;
  setMobilePane: (pane: MobilePane) => void;
  setMobileAsideSnap: (which: 'files' | 'details', snap: MobileAsideSnap) => void;
  setDesktopAside: (which: 'left' | 'right', snap: MobileAsideSnap) => void;
  toggleDesktopAside: (which: 'left' | 'right') => void;
  setPanel: (panel: SidePanel) => void;
  select: (path: string | null) => void;
  setHovered: (path: string | null) => void;
  setFocusGroup: (group: string | null) => void;
  toggleFolder: (path: string, open?: boolean) => void;
  setQuery: (query: string) => void;
  setStatus: (status: LoadStatus) => void;
  setLoaderOpen: (open: boolean) => void;
  setAiSettingsOpen: (open: boolean) => void;
  flyTo: (position: [number, number, number], distance: number) => void;
}

function defaultExpanded(manifest: AtlasManifest): Set<string> {
  const open = new Set<string>(['.']);
  for (const folder of manifest.folders) if (folder.depth === 1) open.add(folder.path);
  return open;
}

export const useAtlas = create<AtlasState>((set, get) => ({
  manifest: null,
  rawManifest: null,
  hideNoise: true,
  index: null,
  origin: null,
  positions: null,
  sources: null,
  githubProject: null,
  shareTarget: null,
  sourcesUrl: null,
  view: 'galaxy',
  panel: 'story',
  selected: null,
  hovered: null,
  focusGroup: null,
  expanded: new Set(['.']),
  query: '',
  status: { phase: 'idle', message: '', progress: null },
  loaderOpen: false,
  aiSettingsOpen: false,
  focus: null,
  flowStep: null,
  activeRuntimeFlowId: null,
  treeDensity: 'files',
  treeMap: '3d',
  mobilePane: 'map',
  mobileAsideSnap: { files: 'expanded', details: 'expanded' },
  desktopAside: { left: 'expanded', right: 'expanded' },
  mobileDetailGlow: false,

  setProject: ({
    manifest,
    origin,
    positions,
    sources,
    sourcesUrl = null,
    githubProject = null,
  }) => {
    const hideNoise = get().hideNoise;
    const derived = { ...manifest, insights: deriveInsights(manifest) };
    const enrichedRaw = derived.insights?.profile
      ? {
          ...derived,
          story: tuneStoryForProfile(derived.story, derived.insights.profile, derived.files),
        }
      : derived;
    const active = hideNoise ? filterCleanManifest(enrichedRaw) : enrichedRaw;
    // Cached layouts from before a filter change no longer line up with the file list
    const activePositions = positions?.length === active.files.length * 3 ? positions : null;
    set({
      manifest: active,
      rawManifest: enrichedRaw,
      index: buildIndex(active),
      origin,
      positions: activePositions,
      sources,
      sourcesUrl,
      githubProject,
      shareTarget: null,
      selected: null,
      hovered: null,
      focusGroup: null,
      expanded: defaultExpanded(active),
      query: '',
      panel: 'story',
      view: 'galaxy',
      focus: null,
      flowStep: null,
      activeRuntimeFlowId: null,
      treeDensity: active.totalFiles > 200 ? 'compact' : 'files',
      treeMap: '3d',
      mobilePane: 'map',
      mobileAsideSnap: { files: 'expanded', details: 'expanded' },
      desktopAside: { left: 'expanded', right: 'expanded' },
      mobileDetailGlow: false,
    });
  },
  setPositions: (positions) => set({ positions }),
  setSources: (sources) => set({ sources }),
  setShareTarget: (shareTarget) => set({ shareTarget }),
  setView: (view) =>
    set({
      view,
      flowStep: null,
      activeRuntimeFlowId: null,
      focus: null,
      selected: null,
      hovered: null,
      focusGroup: null,
    }),
  setFlowStep: (flowStep) => set({ flowStep }),
  setActiveRuntimeFlowId: (activeRuntimeFlowId) =>
    set({ activeRuntimeFlowId, flowStep: activeRuntimeFlowId ? 0 : null }),
  setHideNoise: (hideNoise) => {
    const { rawManifest } = get();
    if (!rawManifest) {
      set({ hideNoise });
      return;
    }
    const active = hideNoise ? filterCleanManifest(rawManifest) : rawManifest;
    set({
      hideNoise,
      manifest: active,
      index: buildIndex(active),
      positions: null,
      expanded: defaultExpanded(active),
      selected: null,
      hovered: null,
      focusGroup: null,
      flowStep: null,
      activeRuntimeFlowId: null,
      treeDensity: active.totalFiles > 200 ? 'compact' : 'files',
    });
  },
  setTreeDensity: (treeDensity) => set({ treeDensity }),
  setTreeMap: (treeMap) => set({ treeMap }),
  setMobilePane: (mobilePane) =>
    set((state) => ({
      mobilePane,
      mobileDetailGlow: mobilePane === 'details' ? false : state.mobileDetailGlow,
      mobileAsideSnap:
        mobilePane === 'map'
          ? state.mobileAsideSnap
          : { ...state.mobileAsideSnap, [mobilePane]: 'expanded' as const },
    })),
  setMobileAsideSnap: (which, snap) =>
    set((state) => ({
      mobileAsideSnap: { ...state.mobileAsideSnap, [which]: snap },
      mobileDetailGlow: which === 'details' && snap === 'expanded' ? false : state.mobileDetailGlow,
    })),
  setDesktopAside: (which, snap) =>
    set((state) => ({
      desktopAside: { ...state.desktopAside, [which]: snap },
    })),
  toggleDesktopAside: (which) =>
    set((state) => ({
      desktopAside: {
        ...state.desktopAside,
        [which]: state.desktopAside[which] === 'collapsed' ? 'expanded' : 'collapsed',
      },
    })),
  setPanel: (panel) => set({ panel }),
  select: (path) => {
    const { index, expanded } = get();
    if (!path || !index || (!index.files.has(path) && !index.folders.has(path))) {
      set({ selected: null, mobileDetailGlow: false });
      return;
    }
    const next = new Set(expanded);
    for (const folder of ancestorFolders(path)) next.add(folder);
    const mobile = typeof window !== 'undefined' && window.matchMedia('(width <= 860px)').matches;
    const pane = get().mobilePane;
    if (mobile && (pane === 'map' || pane === 'files')) {
      set({
        selected: path,
        expanded: next,
        panel: 'inspector',
        mobileDetailGlow: true,
      });
      return;
    }
    set({
      selected: path,
      expanded: next,
      panel: 'inspector',
      mobileDetailGlow: false,
    });
  },
  setHovered: (path) => {
    if (get().hovered !== path) set({ hovered: path });
  },
  setFocusGroup: (focusGroup) => {
    if (get().focusGroup !== focusGroup) set({ focusGroup });
  },
  toggleFolder: (path, open) => {
    const next = new Set(get().expanded);
    const shouldOpen = open ?? !next.has(path);
    if (shouldOpen) next.add(path);
    else next.delete(path);
    set({ expanded: next });
  },
  setQuery: (query) => set({ query }),
  setStatus: (status) => set({ status }),
  setLoaderOpen: (loaderOpen) => set({ loaderOpen }),
  setAiSettingsOpen: (aiSettingsOpen) => set({ aiSettingsOpen }),
  flyTo: (position, distance) =>
    set({ focus: { position, distance, nonce: (get().focus?.nonce ?? 0) + 1 } }),
}));

export function positionOf(
  path: string,
  index: AtlasIndex | null,
  positions: Float32Array | null,
): [number, number, number] | null {
  if (!index || !positions) return null;
  const i = index.order.get(path);
  if (i === undefined) return null;
  return [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
}
