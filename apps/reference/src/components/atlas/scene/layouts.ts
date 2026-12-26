import type { AtlasManifest, AtlasFlowStage, AtlasPerspectiveId } from '@agency/atlas';
import { roleColor } from '../../../lib/role-colors';
import type { AtlasIndex, TreeDensity } from '../store';

export type Vec3 = [number, number, number];

export interface TreeNode3D {
  path: string;
  name: string;
  kind: 'folder' | 'file';
  parent: string | null;
  depth: number;
  position: Vec3;
  color: string;
  size: number;
  expanded: boolean;
}

/** Files shown per expanded folder before the rest are summarized. */
const MAX_FILES_PER_FOLDER = 48;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Radial cone tree: the root sits on top, each level drops down and fans out on
 * a wider ring, and every subtree gets an angular wedge sized by its visible leaves.
 * A folder's own files orbit it on an evenly spaced halo, so no two dots overlap.
 */
export function computeTreeLayout(
  index: AtlasIndex,
  expanded: Set<string>,
  rootName: string,
  density: TreeDensity = 'files',
): TreeNode3D[] {
  const leaves = new Map<string, number>();
  const countLeaves = (folder: string): number => {
    const entry = index.children.get(folder);
    if (!entry || !expanded.has(folder)) {
      leaves.set(folder, 1);
      return 1;
    }
    let total = density === 'files' ? Math.min(entry.files.length, MAX_FILES_PER_FOLDER) : 0;
    for (const child of entry.folders) total += countLeaves(child);
    const value = Math.max(total, 1);
    leaves.set(folder, value);
    return value;
  };
  countLeaves('.');

  const nodes: TreeNode3D[] = [];
  const RING = 9;
  const DROP = 7;
  const ROOT_Y = 10;
  const place = (path: string, depth: number, a0: number, a1: number, parent: string | null) => {
    const angle = (a0 + a1) / 2;
    const radius = depth * RING;
    const folder = index.folders.get(path);
    const isOpen = expanded.has(path);
    const position: Vec3 = [
      Math.cos(angle) * radius,
      ROOT_Y - depth * DROP,
      Math.sin(angle) * radius,
    ];
    nodes.push({
      path,
      name: path === '.' ? rootName : (folder?.name ?? path),
      kind: 'folder',
      parent,
      depth,
      position,
      color: roleColor(folder?.dominantRole ?? 'other'),
      size: 0.62 + Math.min(0.48, Math.log10((folder?.fileCount ?? 1) + 1) * 0.22),
      expanded: isOpen,
    });
    if (!isOpen) return;
    const entry = index.children.get(path);
    if (!entry) return;
    const total = leaves.get(path) ?? 1;
    let cursor = a0;
    const span = a1 - a0;
    for (const child of entry.folders) {
      const share = ((leaves.get(child) ?? 1) / total) * span;
      place(child, depth + 1, cursor, cursor + share, path);
      cursor += share;
    }

    if (density === 'compact') return;

    // The folder's own files form an evenly spaced halo around it (Fibonacci sphere, squashed
    // vertically so the halo stays between this level and the next).
    const files = entry.files.slice(0, MAX_FILES_PER_FOLDER);
    const n = files.length;
    const haloRadius = 3.4 + Math.sqrt(n) * 0.82;
    files.forEach((filePath, i) => {
      const file = index.files.get(filePath);
      const t = (i + 0.5) / n;
      const y = 1 - 2 * t;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * GOLDEN_ANGLE;
      nodes.push({
        path: filePath,
        name: file?.name ?? filePath,
        kind: 'file',
        parent: path,
        depth: depth + 1,
        position: [
          position[0] + Math.cos(theta) * ring * haloRadius,
          position[1] - 1.5 + y * haloRadius * 0.5,
          position[2] + Math.sin(theta) * ring * haloRadius,
        ],
        color: roleColor(file?.role ?? 'other'),
        size: 0.92 + Math.min(0.18, Math.log10((file?.lines ?? 0) + 1) * 0.055),
        expanded: false,
      });
    });
  };
  place('.', 0, 0, Math.PI * 2, null);
  return nodes;
}

export interface TreeNode2D {
  path: string;
  name: string;
  kind: 'folder' | 'file';
  parent: string | null;
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

const ICI_COL = 52;
const ICI_MIN_H = 14;

/** Horizontal icicle map: depth goes right, subtree height is proportional to visible leaves. */
export function computeTree2DLayout(
  index: AtlasIndex,
  expanded: Set<string>,
  rootName: string,
  density: TreeDensity,
): { nodes: TreeNode2D[]; width: number; height: number } {
  const leaves = new Map<string, number>();
  const count = (folder: string): number => {
    const entry = index.children.get(folder);
    if (!entry || !expanded.has(folder)) {
      leaves.set(folder, 1);
      return 1;
    }
    let total = density === 'files' ? entry.files.length : 0;
    for (const child of entry.folders) total += count(child);
    const value = Math.max(total, 1);
    leaves.set(folder, value);
    return value;
  };
  const totalLeaves = count('.');
  const totalH = Math.max(ICI_MIN_H, totalLeaves * ICI_MIN_H);
  const nodes: TreeNode2D[] = [];
  let maxW = 0;

  const parentOf = (path: string) =>
    path === '.' ? null : path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '.';

  const place = (path: string, depth: number, y0: number, y1: number) => {
    const folder = index.folders.get(path);
    const h = Math.max(ICI_MIN_H, y1 - y0);
    const x = depth * ICI_COL;
    const w = ICI_COL * 2.2;
    maxW = Math.max(maxW, x + w);
    nodes.push({
      path,
      name: path === '.' ? rootName : (folder?.name ?? path),
      kind: 'folder',
      parent: parentOf(path),
      depth,
      x,
      y: y0,
      width: w,
      height: h,
      color: roleColor(folder?.dominantRole ?? 'other'),
    });
    if (!expanded.has(path)) return;
    const entry = index.children.get(path);
    if (!entry) return;
    const leafCount = leaves.get(path) ?? 1;
    const span = y1 - y0;
    let cursor = y0;
    const childSpan = (child: string) => ((leaves.get(child) ?? 1) / leafCount) * span;
    for (const child of entry.folders) {
      const share = childSpan(child);
      place(child, depth + 1, cursor, cursor + share);
      cursor += share;
    }
    if (density === 'files') {
      const fileShare = span / leafCount;
      for (const filePath of entry.files) {
        const file = index.files.get(filePath);
        nodes.push({
          path: filePath,
          name: file?.name ?? filePath,
          kind: 'file',
          parent: path,
          depth: depth + 1,
          x: (depth + 1) * ICI_COL,
          y: cursor,
          width: w * 0.85,
          height: Math.max(ICI_MIN_H, fileShare),
          color: roleColor(file?.role ?? 'other'),
        });
        cursor += fileShare;
      }
    }
  };
  place('.', 0, 0, totalH);
  return { nodes, width: maxW + ICI_COL, height: totalH };
}

export interface FlowStage3D {
  id: string;
  label: string;
  index: number;
  x: number;
  height: number;
  depth: number;
  files: Array<{ path: string; position: Vec3; color: string }>;
  total: number;
}

const MAX_FILES_PER_STAGE = 72;

/** One colour per flow layer; the Flow guide reuses these so chips match their lanes. */
export const LANE_COLORS = [
  '#7cf7d4',
  '#5ee0ff',
  '#a597ff',
  '#ff8cc6',
  '#ffa77a',
  '#ffcf7a',
  '#8bf7a0',
];

/** Stages of the selected traced flow, or the project's layers when none is selected. */
export function flowStagesFor(manifest: AtlasManifest, flowId: string | null): FlowStageInput[] {
  const traced = flowId ? manifest.insights?.runtimeFlows.find((f) => f.id === flowId) : undefined;
  if (!traced) return manifest.flow.stages;
  return traced.steps.map((step) => ({
    id: step.id,
    label: step.label,
    description: step.safetyGated
      ? 'At least one file here is a guard or imports one (auth, approval, path check, or audit).'
      : 'No file here imports a guard directly.',
    files: step.files,
  }));
}

export type FlowStageInput = Pick<AtlasFlowStage, 'id' | 'label' | 'description' | 'files'>;

/** Lanes left to right in data-flow order, each holding a grid of its real files. */
export function computeFlowLayout(
  manifest: AtlasManifest,
  source: readonly FlowStageInput[] = manifest.flow.stages,
): {
  stages: FlowStage3D[];
  links: Array<[string, string]>;
} {
  const byPath = new Map(manifest.files.map((f) => [f.path, f]));
  const n = source.length;
  const GAP = 13;
  const stages = source.map<FlowStage3D>((stage, i) => {
    const files = stage.files.slice(0, MAX_FILES_PER_STAGE);
    const cols = Math.max(1, Math.ceil(Math.sqrt(files.length / 1.6)));
    const rows = Math.max(1, Math.ceil(files.length / cols));
    const x = (i - (n - 1) / 2) * GAP;
    return {
      id: stage.id,
      label: stage.label,
      index: i,
      x,
      height: Math.max(8, rows * 3.15 + 3.4),
      depth: Math.max(8, cols * 3.15 + 3.4),
      total: stage.files.length,
      files: files.map((path, j) => {
        const row = Math.floor(j / cols);
        const col = j % cols;
        return {
          path,
          position: [x, (rows - 1) * 1.57 - row * 3.15, (col - (cols - 1) / 2) * 3.15] as Vec3,
          color: roleColor(byPath.get(path)?.role ?? 'other'),
        };
      }),
    };
  });

  const stageOf = new Map<string, number>();
  stages.forEach((stage) => stage.files.forEach((f) => stageOf.set(f.path, stage.index)));
  const links: Array<[string, string]> = [];
  for (const edge of manifest.edges) {
    const a = stageOf.get(edge.from);
    const b = stageOf.get(edge.to);
    if (a === undefined || b === undefined || a === b) continue;
    // Draw links in flow direction: the earlier stage feeds the later one
    links.push(a < b ? [edge.from, edge.to] : [edge.to, edge.from]);
    if (links.length > 600) break;
  }
  return { stages, links };
}

const PERSPECTIVE_COLORS: Record<string, string> = {
  ui: '#5ee0ff',
  api: '#7cf7d4',
  security: '#ff8fa3',
  service: '#a597ff',
  ai: '#f5a6ff',
  tooling: '#ffd479',
  data: '#8fb8ff',
  infra: '#ffb27a',
  risk: '#ff8f6b',
  other: '#9aa7b8',
};

export type PerspectiveLayoutMode =
  | 'layers'
  | 'islands'
  | 'boundary'
  | 'gravity'
  | 'field'
  | 'columns'
  | 'banks'
  | 'pipeline'
  | 'stages'
  | 'wall'
  | 'territories'
  | 'path'
  | 'ports'
  | 'ripple'
  | 'strata'
  | 'board'
  | 'clock'
  | 'stores'
  | 'fork'
  | 'bench'
  | 'constellation'
  | 'leak'
  | 'plan'
  | 'trust'
  | 'observe'
  | 'race'
  | 'forge'
  | 'tempo'
  | 'spend'
  | 'fog'
  | 'actors'
  | 'stageset'
  | 'packs'
  | 'ask';

export interface PerspectiveFile3D {
  path: string;
  position: Vec3;
  color: string;
}

export interface PerspectiveNode3D {
  id: string;
  label: string;
  kind: string;
  detail: string;
  color: string;
  position: Vec3;
  labelPosition: Vec3;
  radius: number;
  height: number;
  files: PerspectiveFile3D[];
  total: number;
}

export interface PerspectiveLayout {
  nodes: PerspectiveNode3D[];
  links: Array<{ from: Vec3; to: Vec3 }>;
  span: number;
  mode: PerspectiveLayoutMode;
}

const MAX_PERSPECTIVE_NODES = 18;
const MAX_FILES_PER_NODE = 10;

const MODE_FOR: Record<AtlasPerspectiveId, PerspectiveLayoutMode> = {
  shape: 'layers',
  systems: 'islands',
  surface: 'boundary',
  journey: 'stages',
  contracts: 'wall',
  boundaries: 'territories',
  gravity: 'gravity',
  data: 'field',
  risk: 'columns',
  proof: 'banks',
  ship: 'pipeline',
  start: 'path',
  outside: 'ports',
  impact: 'ripple',
  gaps: 'banks',
  languages: 'strata',
  orphans: 'field',
  brief: 'board',
  runtime: 'clock',
  state: 'stores',
  control: 'wall',
  failure: 'fork',
  local: 'bench',
  words: 'constellation',
  seams: 'leak',
  plan: 'plan',
  trust: 'trust',
  observe: 'observe',
  concurrency: 'race',
  build: 'forge',
  time: 'tempo',
  cost: 'spend',
  unknown: 'fog',
  actors: 'actors',
  environments: 'stageset',
  dependencies: 'packs',
  questions: 'ask',
  handoffs: 'islands',
  generated: 'strata',
  lifecycle: 'stages',
  permissions: 'trust',
  lineage: 'pipeline',
  recovery: 'fork',
  hotpath: 'clock',
  secrets: 'trust',
  ownership: 'territories',
  supply: 'packs',
  examples: 'banks',
  purpose: 'board',
  change: 'gravity',
  coupling: 'islands',
  privacy: 'trust',
  quality: 'banks',
  runbook: 'stages',
  events: 'pipeline',
  layering: 'layers',
  tension: 'fork',
  config: 'wall',
  human: 'actors',
  compat: 'stages',
  outcome: 'pipeline',
  interfaces: 'banks',
  assumptions: 'banks',
  decisions: 'board',
  topology: 'islands',
  invariants: 'layers',
  performance: 'pipeline',
  evolution: 'stages',
  workshop: 'banks',
  locale: 'banks',
  tenancy: 'territories',
  compliance: 'banks',
  feedback: 'fork',
  promise: 'board',
  firstrun: 'path',
  integrations: 'ports',
  release: 'stages',
  schedule: 'clock',
  sync: 'fork',
  device: 'islands',
  money: 'pipeline',
  safety: 'trust',
  experiment: 'banks',
};

function placeFiles(
  paths: readonly string[],
  byPath: Map<string, AtlasManifest['files'][number]>,
  origin: Vec3,
  radius: number,
  lift: number,
): PerspectiveFile3D[] {
  const shown = paths.slice(0, MAX_FILES_PER_NODE);
  return shown.flatMap((path, fileIndex) => {
    const file = byPath.get(path);
    if (!file) return [];
    const fileAngle = (fileIndex / Math.max(shown.length, 1)) * Math.PI * 2;
    const dist = shown.length === 1 ? 0 : radius * 0.76;
    return [
      {
        path,
        position: [
          origin[0] + Math.cos(fileAngle) * dist,
          origin[1] + lift + Math.sin(fileIndex * 1.7) * 0.35,
          origin[2] + Math.sin(fileAngle) * dist,
        ] as Vec3,
        color: roleColor(file.role),
      },
    ];
  });
}

function nodeCenter(
  mode: PerspectiveLayoutMode,
  index: number,
  count: number,
  weight: number,
  maxWeight: number,
  span: number,
): { position: Vec3; radius: number; height: number } {
  const radius = 2.4 + Math.min(4.2, Math.log2(weight + 1) * 0.42);
  if (mode === 'layers') {
    const y = (count - 1 - index) * 8.4;
    return { position: [0, y, 0], radius: Math.max(radius, 6.2), height: 0.55 };
  }
  if (mode === 'board' || mode === 'plan') {
    const y = (count - 1 - index) * 13.4;
    return {
      position: [0, y, 0],
      radius: Math.max(radius, 9.6),
      height: 0.9,
    };
  }
  if (mode === 'clock' || mode === 'fork' || mode === 'bench') {
    const gap = mode === 'fork' ? 20 : 18;
    const x = (index - (count - 1) / 2) * gap;
    const y = mode === 'fork' ? (index % 2 === 0 ? 5 : -3) : mode === 'clock' ? 2.4 : 1.2;
    return { position: [x, y, 0], radius: Math.max(radius, 7.4), height: 1.35 };
  }
  if (mode === 'stores') {
    if (index === 0) return { position: [0, 1.4, 0], radius: radius + 1.4, height: 1.2 };
    const angle = ((index - 1) / Math.max(count - 1, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = 14 + index * 3.2;
    return {
      position: [Math.cos(angle) * ring, 0.5, Math.sin(angle) * ring],
      radius,
      height: 0.7,
    };
  }
  if (mode === 'constellation') {
    const angle = index * 2.399963;
    const ring = 8 + Math.sqrt(index) * 8;
    return {
      position: [Math.cos(angle) * ring, (index % 4) * 1.6, Math.sin(angle) * ring],
      radius: Math.max(radius, 3.6),
      height: 0.7,
    };
  }
  if (mode === 'leak') {
    const side = index % 2 === 0 ? -1 : 1;
    const row = Math.floor(index / 2);
    return {
      position: [side * 18, 2.4 - row * 1.2, (row - 0.5) * 16],
      radius: Math.max(radius, 5.2),
      height: 0.9,
    };
  }
  if (mode === 'trust') {
    if (count <= 1) return { position: [0, 2.2, 0], radius: Math.max(radius, 9.2), height: 1.4 };
    if (count === 2) {
      return {
        position: [index === 0 ? -12 : 12, 1.8, 0],
        radius: Math.max(radius, 9.4),
        height: 1.35,
      };
    }
    if (index === 0) return { position: [0, 2.6, 0], radius: Math.max(radius, 8.8), height: 1.4 };
    const angle = ((index - 1) / Math.max(count - 1, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = 28 + Math.min(count, 6);
    return {
      position: [Math.cos(angle) * ring, 1.1, Math.sin(angle) * ring],
      radius: Math.max(radius, 7.4),
      height: 1.2,
    };
  }
  if (mode === 'observe' || mode === 'spend') {
    const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = mode === 'spend' ? 16 : 15;
    return {
      position: [Math.cos(angle) * ring, 1.2, Math.sin(angle) * ring],
      radius: Math.max(radius, 4.4),
      height: 0.9,
    };
  }
  if (mode === 'race' || mode === 'tempo') {
    const gap = 22;
    const x = (index - (count - 1) / 2) * gap;
    const y = mode === 'race' ? (index % 2 === 0 ? 5.2 : -2.4) : 2.2;
    return { position: [x, y, 0], radius: Math.max(radius, 4.6), height: 1.1 };
  }
  if (mode === 'forge') {
    const x = (index - (count - 1) / 2) * 22;
    return { position: [x, 1.6, index * 0.8], radius: Math.max(radius, 4.4), height: 1.05 };
  }
  if (mode === 'fog' || mode === 'ask') {
    const angle = index * 2.399963;
    const ring = 8 + Math.sqrt(index) * 10;
    return {
      position: [Math.cos(angle) * ring, (index % 3) * 1.8, Math.sin(angle) * ring],
      radius: Math.max(radius, 5.2),
      height: 0.8,
    };
  }
  if (mode === 'actors') {
    const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = count <= 1 ? 0 : 18;
    return {
      position: [Math.cos(angle) * ring, 1.4, Math.sin(angle) * ring],
      radius: Math.max(radius, 5.4),
      height: 1,
    };
  }
  if (mode === 'stageset') {
    const y = (count - 1 - index) * 11.2;
    return { position: [0, y, 0], radius: Math.max(radius, 8.4), height: 0.7 };
  }
  if (mode === 'packs') {
    const cols = Math.min(Math.max(count, 1), 3);
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      position: [(col - (cols - 1) / 2) * 20, 1.4, row * 16],
      radius: Math.max(radius, 5.2),
      height: 1,
    };
  }
  if (mode === 'pipeline' || mode === 'stages' || mode === 'wall' || mode === 'path') {
    const gap = mode === 'pipeline' ? 28 : mode === 'wall' ? 16 : mode === 'path' ? 18 : 18;
    const x = (index - (count - 1) / 2) * gap;
    const y = mode === 'path' ? 6 - index * 2.4 : mode === 'wall' ? 2.2 : 1.4;
    return {
      position: [x, y, mode === 'path' ? index * 1.2 : 0],
      radius: Math.max(radius, mode === 'pipeline' ? 9.2 : 7.2),
      height: 1.3,
    };
  }
  if (mode === 'ports') {
    const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = count <= 1 ? 0 : Math.max(28, count * 6.4);
    return {
      position: [Math.cos(angle) * ring, 1.2, Math.sin(angle) * ring],
      radius: Math.max(radius, 7.6),
      height: 1.1,
    };
  }
  if (mode === 'ripple') {
    const ring = index === 0 ? 0 : 11 + (index - 1) * 9;
    return {
      position: [ring, 1.1, 0],
      radius: Math.max(radius, index === 0 ? 6.2 : 5.4 + index),
      height: 0.8,
    };
  }
  if (mode === 'strata') {
    const y = (count - 1 - index) * 7.2;
    return { position: [0, y, 0], radius: Math.max(radius, 5.6), height: 0.5 };
  }
  if (mode === 'columns') {
    const x = (index - (count - 1) / 2) * 22;
    const height = 2.4 + (weight / Math.max(maxWeight, 1)) * 11;
    return { position: [x, height / 2, 0], radius: 2.8, height };
  }
  if (mode === 'banks') {
    const cols = Math.min(Math.max(count, 1), 4);
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      position: [(col - (cols - 1) / 2) * 20, 1, row * 16],
      radius: Math.max(radius, 7.6),
      height: 1,
    };
  }
  if (mode === 'gravity') {
    if (index === 0) return { position: [0, 1.5, 0], radius: Math.max(radius, 7.2), height: 1.5 };
    const angle = ((index - 1) / Math.max(count - 1, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = 12 + (1 - weight / Math.max(maxWeight, 1)) * 3;
    return {
      position: [Math.cos(angle) * ring, 0.4, Math.sin(angle) * ring],
      radius: Math.max(radius, 6.4),
      height: 0.8,
    };
  }
  if (mode === 'boundary') {
    const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
    const ring = count <= 1 ? 0 : Math.max(16, span * 0.34);
    return {
      position: [Math.cos(angle) * ring, 0.8, Math.sin(angle) * ring],
      radius,
      height: 0.8,
    };
  }
  if (mode === 'field') {
    const angle = index * 2.399963;
    const ring = 6 + Math.sqrt(index) * 7;
    return {
      position: [Math.cos(angle) * ring, (index % 3) * 1.4, Math.sin(angle) * ring],
      radius,
      height: 0.7,
    };
  }
  // islands and territories: a loose grid with height from weight
  const gap = mode === 'territories' ? 20 : 18;
  const cols = Math.max(2, Math.ceil(Math.sqrt(count)));
  const col = index % cols;
  const row = Math.floor(index / cols);
  const rows = Math.ceil(count / cols);
  const x = (col - (cols - 1) / 2) * gap;
  const z = (row - (rows - 1) / 2) * gap;
  const y = 0.6 + (weight / Math.max(maxWeight, 1)) * 4;
  return { position: [x, y, z], radius: Math.max(radius, 6.6), height: y };
}

function labelFor(
  mode: PerspectiveLayoutMode,
  position: Vec3,
  radius: number,
  height: number,
  index: number,
  narrow = false,
): Vec3 {
  const stagger =
    index % 2 === 0
      ? 0
      : mode === 'trust'
        ? 4.2
        : mode === 'pipeline' || mode === 'ports'
          ? 4.8
          : 2.8;
  if (
    mode === 'layers' ||
    mode === 'strata' ||
    mode === 'board' ||
    mode === 'plan' ||
    mode === 'stageset'
  ) {
    const gap = narrow ? 19.5 : 14.4;
    return [-radius - gap, position[1] + (narrow ? 2.1 : 1.15), position[2]];
  }
  if (mode === 'gravity' || mode === 'islands' || mode === 'territories') {
    return [position[0], position[1] + radius + 3.8 + stagger, position[2]];
  }
  if (mode === 'columns') {
    return [position[0], position[1] + height / 2 + 2.2 + stagger, position[2]];
  }
  if (
    mode === 'stages' ||
    mode === 'wall' ||
    mode === 'pipeline' ||
    mode === 'banks' ||
    mode === 'path' ||
    mode === 'clock' ||
    mode === 'fork' ||
    mode === 'bench' ||
    mode === 'leak' ||
    mode === 'trust' ||
    mode === 'race' ||
    mode === 'tempo' ||
    mode === 'forge' ||
    mode === 'ports'
  ) {
    return [position[0], position[1] + radius + 4.4 + stagger, position[2]];
  }
  return [position[0], position[1] + radius + 2.8, position[2]];
}

/** Places each perspective with a layout that matches the question that view asks. */
const WIDE_MODES = new Set<PerspectiveLayoutMode>([
  'columns',
  'pipeline',
  'banks',
  'stages',
  'wall',
  'path',
  'clock',
  'fork',
  'bench',
  'leak',
  'trust',
  'race',
  'tempo',
  'forge',
  'actors',
  'packs',
  'territories',
  'islands',
  'gravity',
  'boundary',
  'stores',
  'field',
  'ports',
  'ripple',
  'ask',
  'fog',
  'observe',
  'spend',
  'constellation',
]);

export function computePerspectiveLayout(
  manifest: AtlasManifest,
  perspectiveId: AtlasPerspectiveId,
  narrow = false,
): PerspectiveLayout {
  const perspective = manifest.insights?.perspectives?.find((item) => item.id === perspectiveId);
  const mode = MODE_FOR[perspectiveId];
  const keepOrder =
    perspectiveId === 'shape' ||
    perspectiveId === 'proof' ||
    perspectiveId === 'ship' ||
    perspectiveId === 'journey' ||
    perspectiveId === 'start' ||
    perspectiveId === 'impact' ||
    perspectiveId === 'gaps' ||
    perspectiveId === 'languages' ||
    perspectiveId === 'brief' ||
    perspectiveId === 'runtime' ||
    perspectiveId === 'failure' ||
    perspectiveId === 'local' ||
    perspectiveId === 'seams' ||
    perspectiveId === 'plan' ||
    perspectiveId === 'trust' ||
    perspectiveId === 'build' ||
    perspectiveId === 'time' ||
    perspectiveId === 'concurrency' ||
    perspectiveId === 'environments' ||
    perspectiveId === 'questions' ||
    perspectiveId === 'generated' ||
    perspectiveId === 'lifecycle' ||
    perspectiveId === 'permissions' ||
    perspectiveId === 'lineage' ||
    perspectiveId === 'recovery' ||
    perspectiveId === 'hotpath' ||
    perspectiveId === 'secrets' ||
    perspectiveId === 'ownership' ||
    perspectiveId === 'supply' ||
    perspectiveId === 'examples' ||
    perspectiveId === 'purpose' ||
    perspectiveId === 'change' ||
    perspectiveId === 'quality' ||
    perspectiveId === 'runbook' ||
    perspectiveId === 'events' ||
    perspectiveId === 'layering' ||
    perspectiveId === 'tension' ||
    perspectiveId === 'config' ||
    perspectiveId === 'compat' ||
    perspectiveId === 'outcome' ||
    perspectiveId === 'interfaces' ||
    perspectiveId === 'assumptions' ||
    perspectiveId === 'decisions' ||
    perspectiveId === 'topology' ||
    perspectiveId === 'invariants' ||
    perspectiveId === 'performance' ||
    perspectiveId === 'evolution' ||
    perspectiveId === 'workshop' ||
    perspectiveId === 'locale' ||
    perspectiveId === 'tenancy' ||
    perspectiveId === 'compliance' ||
    perspectiveId === 'feedback' ||
    perspectiveId === 'promise' ||
    perspectiveId === 'firstrun' ||
    perspectiveId === 'integrations' ||
    perspectiveId === 'release' ||
    perspectiveId === 'schedule' ||
    perspectiveId === 'sync' ||
    perspectiveId === 'device' ||
    perspectiveId === 'money' ||
    perspectiveId === 'safety' ||
    perspectiveId === 'experiment';
  const source = keepOrder
    ? [...(perspective?.nodes ?? [])]
    : [...(perspective?.nodes ?? [])].sort((a, b) => b.weight - a.weight);
  const kept = source.slice(0, MAX_PERSPECTIVE_NODES);
  const rest = source.slice(MAX_PERSPECTIVE_NODES);
  if (rest.length > 0) {
    kept.push({
      id: 'more',
      label: 'More',
      kind: 'other',
      files: rest.flatMap((item) => item.files).slice(0, 40),
      weight: rest.reduce((sum, item) => sum + item.weight, 0),
      detail: `${rest.length} smaller groups`,
    });
  }

  const byPath = new Map(manifest.files.map((file) => [file.path, file]));
  const span = Math.max(36, kept.length * 10);
  const maxWeight = Math.max(...kept.map((item) => item.weight), 1);
  const compact =
    kept.length > 0 &&
    kept.length <= 6 &&
    (WIDE_MODES.has(mode) || mode === 'islands' || mode === 'territories' || mode === 'packs');
  const placeMode = narrow
    ? 'plan'
    : compact && mode !== 'layers' && mode !== 'board'
      ? 'board'
      : mode;
  const nodes = kept.map((item, index) => {
    const placed = nodeCenter(placeMode, index, kept.length, item.weight, maxWeight, span);
    return {
      id: item.id,
      label: item.label,
      kind: item.kind,
      detail: item.detail,
      color: PERSPECTIVE_COLORS[item.kind] ?? PERSPECTIVE_COLORS.other!,
      position: placed.position,
      labelPosition: labelFor(
        placeMode,
        placed.position,
        placed.radius,
        placed.height,
        index,
        narrow,
      ),
      radius: placed.radius,
      height: placed.height,
      files: placeFiles(
        item.files,
        byPath,
        placed.position,
        placed.radius,
        mode === 'columns' ? placed.height / 2 : 0.4,
      ),
      total: item.files.length,
    };
  });

  const center = new Map(nodes.map((item) => [item.id, item.position]));
  const links: PerspectiveLayout['links'] = [];
  for (const edge of perspective?.edges ?? []) {
    const from = center.get(edge.from);
    const to = center.get(edge.to);
    if (!from || !to) continue;
    links.push({ from, to });
    if (links.length > 80) break;
  }
  return { nodes, links, span, mode: placeMode };
}
