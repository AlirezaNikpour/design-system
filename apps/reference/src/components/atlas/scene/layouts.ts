import type { AtlasManifest } from '@agency/atlas';
import { roleColor } from '../../../lib/role-colors';
import type { AtlasIndex } from '../store';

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
): TreeNode3D[] {
  const leaves = new Map<string, number>();
  const countLeaves = (folder: string): number => {
    const entry = index.children.get(folder);
    if (!entry || !expanded.has(folder)) {
      leaves.set(folder, 1);
      return 1;
    }
    let total = Math.min(entry.files.length, MAX_FILES_PER_FOLDER);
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

/** Lanes left to right in data-flow order, each holding a grid of its real files. */
export function computeFlowLayout(manifest: AtlasManifest): {
  stages: FlowStage3D[];
  links: Array<[string, string]>;
} {
  const byPath = new Map(manifest.files.map((f) => [f.path, f]));
  const n = manifest.flow.stages.length;
  const GAP = 13;
  const stages = manifest.flow.stages.map<FlowStage3D>((stage, i) => {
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
