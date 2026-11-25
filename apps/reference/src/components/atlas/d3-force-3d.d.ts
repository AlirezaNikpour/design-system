declare module 'd3-force-3d' {
  export interface SimNode {
    index?: number;
    x?: number;
    y?: number;
    z?: number;
    vx?: number;
    vy?: number;
    vz?: number;
    [key: string]: unknown;
  }

  export interface SimLink<N extends SimNode = SimNode> {
    source: string | number | N;
    target: string | number | N;
    [key: string]: unknown;
  }

  export interface Force<N extends SimNode = SimNode> {
    (alpha: number): void;
    initialize?: (nodes: N[], ...args: unknown[]) => void;
  }

  export interface Simulation<N extends SimNode = SimNode> {
    nodes(): N[];
    nodes(nodes: N[]): Simulation<N>;
    numDimensions(dimensions: 1 | 2 | 3): Simulation<N>;
    force(name: string, force: Force<N> | null): Simulation<N>;
    alpha(alpha: number): Simulation<N>;
    alphaDecay(decay: number): Simulation<N>;
    velocityDecay(decay: number): Simulation<N>;
    stop(): Simulation<N>;
    tick(iterations?: number): Simulation<N>;
  }

  export interface LinkForce<N extends SimNode = SimNode> extends Force<N> {
    id(accessor: (node: N) => string): LinkForce<N>;
    distance(distance: number | ((link: SimLink<N>) => number)): LinkForce<N>;
    strength(strength: number | ((link: SimLink<N>) => number)): LinkForce<N>;
  }

  export interface ManyBodyForce<N extends SimNode = SimNode> extends Force<N> {
    strength(strength: number | ((node: N) => number)): ManyBodyForce<N>;
    distanceMax(distance: number): ManyBodyForce<N>;
  }

  export interface PositionForce<N extends SimNode = SimNode> extends Force<N> {
    strength(strength: number | ((node: N) => number)): PositionForce<N>;
  }

  export function forceSimulation<N extends SimNode = SimNode>(
    nodes?: N[],
    numDimensions?: 1 | 2 | 3,
  ): Simulation<N>;
  export function forceLink<N extends SimNode = SimNode>(links?: SimLink<N>[]): LinkForce<N>;
  export function forceManyBody<N extends SimNode = SimNode>(): ManyBodyForce<N>;
  export function forceX<N extends SimNode = SimNode>(
    x?: number | ((node: N) => number),
  ): PositionForce<N>;
  export function forceY<N extends SimNode = SimNode>(
    y?: number | ((node: N) => number),
  ): PositionForce<N>;
  export function forceZ<N extends SimNode = SimNode>(
    z?: number | ((node: N) => number),
  ): PositionForce<N>;
  export function forceCenter<N extends SimNode = SimNode>(
    x?: number,
    y?: number,
    z?: number,
  ): Force<N>;
}
