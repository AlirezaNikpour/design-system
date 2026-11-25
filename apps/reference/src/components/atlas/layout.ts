import {
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  forceZ,
  type SimNode,
} from 'd3-force-3d';

export interface LayoutNode {
  id: string;
  cluster: string;
  weight: number;
}

export interface LayoutLink {
  source: string;
  target: string;
}

export interface LayoutInput {
  nodes: LayoutNode[];
  links: LayoutLink[];
}

interface Body extends SimNode {
  id: string;
  cluster: string;
  weight: number;
  cx: number;
  cy: number;
  cz: number;
}

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Force-directed 3D galaxy: clusters sit on a Fibonacci sphere, files are pulled
 * toward their cluster and connected files toward each other. Deterministic for
 * a given input. Returns packed xyz positions in node order.
 */
export function computeGalaxyLayout({ nodes, links }: LayoutInput): Float32Array {
  const clusterSizes = new Map<string, number>();
  for (const node of nodes)
    clusterSizes.set(node.cluster, (clusterSizes.get(node.cluster) ?? 0) + 1);
  const clusters = [...clusterSizes.keys()].sort(
    (a, b) => (clusterSizes.get(b) ?? 0) - (clusterSizes.get(a) ?? 0),
  );
  const radius = 8 + Math.sqrt(nodes.length) * 1.5;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const centers = new Map<string, [number, number, number]>();
  clusters.forEach((cluster, i) => {
    const y = clusters.length === 1 ? 0 : 1 - (i / (clusters.length - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const scale = i === 0 ? 0 : radius;
    centers.set(cluster, [
      Math.cos(theta) * r * scale,
      y * scale * 0.7,
      Math.sin(theta) * r * scale,
    ]);
  });

  const bodies: Body[] = nodes.map((node) => {
    const [cx, cy, cz] = centers.get(node.cluster) ?? [0, 0, 0];
    const jitter = 3 + Math.sqrt(clusterSizes.get(node.cluster) ?? 1);
    return {
      id: node.id,
      cluster: node.cluster,
      weight: node.weight,
      cx,
      cy,
      cz,
      x: cx + (hash(`${node.id}x`) - 0.5) * jitter,
      y: cy + (hash(`${node.id}y`) - 0.5) * jitter,
      z: cz + (hash(`${node.id}z`) - 0.5) * jitter,
    };
  });
  const ids = new Set(bodies.map((b) => b.id));
  const simLinks = links
    .filter((l) => ids.has(l.source) && ids.has(l.target))
    .map((l) => ({ ...l }));

  const simulation = forceSimulation<Body>(bodies, 3)
    .force(
      'link',
      forceLink<Body>(simLinks)
        .id((b) => b.id)
        .distance(4)
        .strength((link) => {
          const s = link.source as Body;
          const t = link.target as Body;
          return s.cluster === t.cluster ? 0.35 : 0.04;
        }),
    )
    .force(
      'charge',
      forceManyBody<Body>()
        .strength((b) => -10 - b.weight * 2)
        .distanceMax(40),
    )
    .force('x', forceX<Body>((b) => b.cx).strength(0.09))
    .force('y', forceY<Body>((b) => b.cy).strength(0.09))
    .force('z', forceZ<Body>((b) => b.cz).strength(0.09))
    .stop();

  const iterations = Math.min(320, 120 + Math.round(40000 / Math.max(nodes.length, 1)));
  simulation.tick(iterations);

  const out = new Float32Array(bodies.length * 3);
  bodies.forEach((b, i) => {
    out[i * 3] = b.x ?? 0;
    out[i * 3 + 1] = b.y ?? 0;
    out[i * 3 + 2] = b.z ?? 0;
  });
  return out;
}
