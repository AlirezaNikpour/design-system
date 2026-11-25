import type { AtlasFile, AtlasFolder, AtlasManifest } from '@agency/atlas';
import { create } from 'zustand';

export type AtlasView = 'galaxy' | 'tree' | 'flow';
export type AtlasOrigin = 'demo' | 'drop' | 'snapshot' | 'cache';
export type SidePanel = 'inspector' | 'story' | 'ask';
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
  index: AtlasIndex | null;
  origin: AtlasOrigin | null;
  /** Packed xyz galaxy layout in `manifest.files` order. */
  positions: Float32Array | null;
  /** Source text for dropped projects (never leaves the device unless sent to AI). */
  sources: Record<string, string> | null;
  /** Where to lazily fetch sources from (demo snapshot). */
  sourcesUrl: string | null;
  view: AtlasView;
  panel: SidePanel;
  selected: string | null;
  hovered: string | null;
  expanded: Set<string>;
  query: string;
  status: LoadStatus;
  loaderOpen: boolean;
  aiSettingsOpen: boolean;
  focus: FocusTarget | null;
  /** Flow view: index of the layer being explained, or null for the whole pipeline. */
  flowStep: number | null;

  setProject: (input: {
    manifest: AtlasManifest;
    origin: AtlasOrigin;
    positions: Float32Array | null;
    sources: Record<string, string> | null;
    sourcesUrl?: string | null;
  }) => void;
  setPositions: (positions: Float32Array) => void;
  setSources: (sources: Record<string, string>) => void;
  setView: (view: AtlasView) => void;
  setFlowStep: (step: number | null) => void;
  setPanel: (panel: SidePanel) => void;
  select: (path: string | null) => void;
  setHovered: (path: string | null) => void;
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
  index: null,
  origin: null,
  positions: null,
  sources: null,
  sourcesUrl: null,
  view: 'galaxy',
  panel: 'story',
  selected: null,
  hovered: null,
  expanded: new Set(['.']),
  query: '',
  status: { phase: 'loading', message: 'Opening Atlas…', progress: null },
  loaderOpen: false,
  aiSettingsOpen: false,
  focus: null,
  flowStep: null,

  setProject: ({ manifest, origin, positions, sources, sourcesUrl = null }) =>
    set({
      manifest,
      index: buildIndex(manifest),
      origin,
      positions,
      sources,
      sourcesUrl,
      selected: null,
      hovered: null,
      expanded: defaultExpanded(manifest),
      query: '',
      panel: 'story',
      view: 'galaxy',
      focus: null,
      flowStep: null,
    }),
  setPositions: (positions) => set({ positions }),
  setSources: (sources) => set({ sources }),
  setView: (view) => set({ view, flowStep: null }),
  setFlowStep: (flowStep) => set({ flowStep }),
  setPanel: (panel) => set({ panel }),
  select: (path) => {
    const { index, expanded } = get();
    if (!path || !index || (!index.files.has(path) && !index.folders.has(path))) {
      set({ selected: null });
      return;
    }
    const next = new Set(expanded);
    for (const folder of ancestorFolders(path)) next.add(folder);
    set({ selected: path, expanded: next, panel: 'inspector' });
  },
  setHovered: (path) => {
    if (get().hovered !== path) set({ hovered: path });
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
