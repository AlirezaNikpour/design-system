/// <reference lib="webworker" />
import { analyzeProject, type AtlasInputFile, type AtlasManifest } from '@agency/atlas';

export interface AnalyzeRequest {
  id: number;
  name: string;
  files: AtlasInputFile[];
}

export type AnalyzeResponse =
  | { id: number; type: 'done'; manifest: AtlasManifest }
  | { id: number; type: 'error'; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<AnalyzeRequest>) => {
  const { id, name, files } = event.data;
  try {
    const manifest = analyzeProject(files, { projectName: name });
    scope.postMessage({ id, type: 'done', manifest } satisfies AnalyzeResponse);
  } catch (error) {
    scope.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : 'Analysis failed',
    } satisfies AnalyzeResponse);
  }
};
