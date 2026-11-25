/// <reference lib="webworker" />
import { computeGalaxyLayout, type LayoutInput } from './layout';

export interface LayoutRequest extends LayoutInput {
  id: number;
}

export type LayoutResponse =
  | { id: number; type: 'done'; positions: Float32Array }
  | { id: number; type: 'error'; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<LayoutRequest>) => {
  const { id, nodes, links } = event.data;
  try {
    const positions = computeGalaxyLayout({ nodes, links });
    scope.postMessage({ id, type: 'done', positions } satisfies LayoutResponse, [positions.buffer]);
  } catch (error) {
    scope.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : 'Layout failed',
    } satisfies LayoutResponse);
  }
};
