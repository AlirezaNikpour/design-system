import { analyzeProject, type AtlasInputFile, type AtlasManifest } from '@agency/atlas';
import type { AnalyzeRequest, AnalyzeResponse } from './analyze.worker';
import type { LayoutInput } from './layout';
import type { LayoutRequest, LayoutResponse } from './layout.worker';

let requestId = 0;

function runWorker<Req extends { id: number }, Res extends { id: number; type: string }>(
  create: () => Worker,
  request: Omit<Req, 'id'>,
  transfer: Transferable[] = [],
): Promise<Res> {
  return new Promise((resolve, reject) => {
    const worker = create();
    const id = ++requestId;
    worker.onmessage = (event: MessageEvent<Res>) => {
      if (event.data.id !== id) return;
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'Worker failed'));
    };
    worker.postMessage({ ...request, id }, transfer);
  });
}

/** Runs `analyzeProject` off the main thread, falling back to in-thread analysis. */
export async function analyzeInWorker(
  name: string,
  files: AtlasInputFile[],
): Promise<AtlasManifest> {
  let response: AnalyzeResponse | null = null;
  if (typeof Worker !== 'undefined') {
    try {
      response = await runWorker<AnalyzeRequest, AnalyzeResponse>(
        () =>
          new Worker(new URL('./analyze.worker.ts', import.meta.url), {
            type: 'module',
            name: 'atlas-analyze',
          }),
        { name, files },
      );
    } catch {
      response = null;
    }
  }
  if (response?.type === 'error') throw new Error(response.message);
  if (response?.type === 'done') return response.manifest;
  return analyzeProject(files, { projectName: name });
}

export function layoutInputFor(manifest: AtlasManifest): LayoutInput {
  return {
    nodes: manifest.files.map((file) => ({
      id: file.path,
      cluster: file.cluster,
      weight: Math.min(8, Math.log2(file.lines + 1) * 0.5 + Math.sqrt(file.dependents.length)),
    })),
    links: manifest.edges
      .filter((e) => e.kind !== 'route')
      .map((e) => ({ source: e.from, target: e.to })),
  };
}

/** Computes 3D galaxy positions (packed xyz in `manifest.files` order). */
export async function layoutInWorker(manifest: AtlasManifest): Promise<Float32Array> {
  const input = layoutInputFor(manifest);
  if (typeof Worker !== 'undefined') {
    try {
      const response = await runWorker<LayoutRequest, LayoutResponse>(
        () =>
          new Worker(new URL('./layout.worker.ts', import.meta.url), {
            type: 'module',
            name: 'atlas-layout',
          }),
        input,
      );
      if (response.type === 'error') throw new Error(response.message);
      return response.positions;
    } catch {
      // Fall through to the main thread
    }
  }
  const { computeGalaxyLayout } = await import('./layout');
  return computeGalaxyLayout(input);
}
