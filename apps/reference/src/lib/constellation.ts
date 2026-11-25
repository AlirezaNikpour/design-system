import type { AtlasManifest, AtlasRole } from '@agency/atlas';
import { ROLE_COLORS } from './role-colors';

export interface ConstellationData {
  /** Flat [x, y, z] triples. */
  positions: number[];
  sizes: number[];
  colors: string[];
  labels: string[];
  roles: AtlasRole[];
  /** Flat [from, to] index pairs. */
  edges: number[];
}

export interface PosterDot {
  x: number;
  y: number;
  r: number;
  color: string;
  depth: number;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Lays the repository graph out as a spiral galaxy: one arm segment per folder cluster. */
export function buildConstellation(manifest: AtlasManifest): ConstellationData {
  const files = manifest.files.filter((f) => f.role !== 'asset' || f.dependents.length > 0);
  const clusters = [...new Set(files.map((f) => f.cluster))].sort(
    (a, b) =>
      files.filter((f) => f.cluster === b).length - files.filter((f) => f.cluster === a).length,
  );
  const clusterCenter = new Map<string, [number, number, number]>();
  clusters.forEach((cluster, k) => {
    const angle = k * 2.399963 + 0.6;
    const radius = 1.1 + Math.sqrt(k + 1) * 1.75;
    clusterCenter.set(cluster, [
      Math.cos(angle) * radius,
      (hash(cluster) - 0.5) * 3.2,
      Math.sin(angle) * radius,
    ]);
  });

  const index = new Map<string, number>();
  const data: ConstellationData = {
    positions: [],
    sizes: [],
    colors: [],
    labels: [],
    roles: [],
    edges: [],
  };
  files.forEach((file, i) => {
    index.set(file.path, i);
    const [cx, cy, cz] = clusterCenter.get(file.cluster) ?? [0, 0, 0];
    const h1 = hash(file.path);
    const h2 = hash(`${file.path}#y`);
    const h3 = hash(`${file.path}#r`);
    const spread = 0.9 + Math.sqrt(files.filter((f) => f.cluster === file.cluster).length) * 0.3;
    const a = h1 * Math.PI * 2;
    const r = Math.sqrt(h3) * spread;
    data.positions.push(
      round(cx + Math.cos(a) * r),
      round(cy + (h2 - 0.5) * spread * 1.3),
      round(cz + Math.sin(a) * r),
    );
    data.sizes.push(
      round(
        0.9 +
          Math.min(
            2.4,
            Math.sqrt(file.dependents.length) * 0.55 + Math.log10(file.lines + 1) * 0.35,
          ),
      ),
    );
    data.colors.push(ROLE_COLORS[file.role]);
    data.labels.push(file.path);
    data.roles.push(file.role);
  });

  for (const edge of manifest.edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    if (from !== undefined && to !== undefined) data.edges.push(from, to);
  }
  return data;
}

/** Projects the constellation for the static SVG poster shown before (or instead of) WebGL. */
export function projectPoster(
  data: ConstellationData,
  width = 1600,
  height = 900,
): { dots: PosterDot[]; lines: string } {
  const camZ = 19;
  const camY = 5.5;
  const tilt = Math.atan2(camY, camZ);
  const focal = 900;
  const project = (i: number) => {
    const x = data.positions[i * 3] ?? 0;
    const y = data.positions[i * 3 + 1] ?? 0;
    const z = data.positions[i * 3 + 2] ?? 0;
    // Rotate around X so the galaxy is seen from slightly above, then perspective-divide
    const y2 = y * Math.cos(tilt) - z * Math.sin(tilt);
    const z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
    const scale = focal / (camZ - z2);
    return { x: width * 0.62 + x * scale, y: height * 0.52 - y2 * scale, depth: scale };
  };
  const count = data.labels.length;
  const projected = Array.from({ length: count }, (_, i) => project(i));
  const dots = projected
    .map((p, i) => ({
      x: round(p.x),
      y: round(p.y),
      r: round((data.sizes[i] ?? 1) * p.depth * 0.0042 + 0.6),
      color: data.colors[i] ?? '#ffffff',
      depth: p.depth,
    }))
    .sort((a, b) => a.depth - b.depth);
  let lines = '';
  for (let e = 0; e < data.edges.length; e += 2) {
    const a = projected[data.edges[e] ?? 0];
    const b = projected[data.edges[e + 1] ?? 0];
    if (a && b) lines += `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`;
  }
  return { dots, lines };
}
