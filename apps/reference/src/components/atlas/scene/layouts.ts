import type { AtlasManifest, AtlasFlowStage } from '@agency/atlas';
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
      size: 0.5 + Math.min(0.55, Math.log10((folder?.fileCount ?? 1) + 1) * 0.25),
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
    const haloRadius = 3 + Math.sqrt(n) * 0.7;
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
        size: 0.12 + Math.min(0.12, Math.log10((file?.lines ?? 0) + 1) * 0.04),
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
      height: Math.max(6, rows * 1.6 + 2),
      depth: Math.max(6, cols * 1.6 + 2),
      total: stage.files.length,
      files: files.map((path, j) => {
        const row = Math.floor(j / cols);
        const col = j % cols;
        return {
          path,
          position: [x, (rows - 1) * 0.8 - row * 1.6, (col - (cols - 1) / 2) * 1.6] as Vec3,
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
