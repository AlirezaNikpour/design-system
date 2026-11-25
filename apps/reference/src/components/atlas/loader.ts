import type { AtlasInputFile, AtlasManifest } from '@agency/atlas';
import { clearLastProject, loadLastProject, saveLastProject } from './cache';
import type { IngestResult, ProgressFn } from './ingest';
import { analyzeInWorker, layoutInWorker } from './pipeline';
import { parseSnapshot } from './snapshot';
import { useAtlas, type AtlasOrigin } from './store';

export const DEMO_MANIFEST_URL = '/atlas/demo.json';
export const DEMO_SOURCES_URL = '/atlas/demo-sources.json';

const store = () => useAtlas.getState();

function fail(error: unknown) {
  store().setStatus({
    phase: 'error',
    message:
      error instanceof Error ? error.message : 'Something went wrong while loading the project.',
    progress: null,
  });
}

async function finishWithLayout(
  manifest: AtlasManifest,
  origin: AtlasOrigin,
  sources: Record<string, string> | null,
) {
  store().setStatus({
    phase: 'layout',
    message: `Arranging ${manifest.totalFiles} files in 3D…`,
    progress: null,
  });
  const positions = await layoutInWorker(manifest);
  // A newer load may have replaced this project while the layout was running
  if (store().manifest !== manifest) return null;
  store().setPositions(positions);
  store().setStatus({ phase: 'ready', message: `${manifest.projectName} is ready.`, progress: 1 });
  if (origin === 'drop' || origin === 'snapshot') {
    void saveLastProject({ manifest, sources, positions, savedAt: new Date().toISOString() });
  }
  return positions;
}

export async function loadDemo() {
  try {
    store().setStatus({
      phase: 'loading',
      message: 'Loading the design system demo…',
      progress: null,
    });
    const response = await fetch(DEMO_MANIFEST_URL);
    if (!response.ok)
      throw new Error(`Demo snapshot missing (${response.status}). Run pnpm generate:data.`);
    const manifest = (await response.json()) as AtlasManifest;
    store().setProject({
      manifest,
      origin: 'demo',
      positions: null,
      sources: null,
      sourcesUrl: DEMO_SOURCES_URL,
    });
    await finishWithLayout(manifest, 'demo', null);
  } catch (error) {
    fail(error);
  }
}

function collectSources(files: AtlasInputFile[]): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const file of files) if (typeof file.content === 'string') sources[file.path] = file.content;
  return sources;
}

/** Reads (folder, picker or ZIP), analyzes in a worker, lays out, then caches the project. */
export async function loadFromSource(read: (onProgress: ProgressFn) => Promise<IngestResult>) {
  try {
    store().setLoaderOpen(false);
    store().setStatus({ phase: 'reading', message: 'Reading files…', progress: 0 });
    const result = await read(({ read: done, total }) =>
      store().setStatus({
        phase: 'reading',
        message: `Reading files… ${done.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`,
        progress: total ? done / total : null,
      }),
    );
    if (result.files.length === 0)
      throw new Error('No source files found. Dependencies and build output are skipped.');
    store().setStatus({
      phase: 'analyzing',
      message: `Analyzing ${result.files.length.toLocaleString('en-US')} files…`,
      progress: null,
    });
    const manifest = await analyzeInWorker(result.name, result.files);
    const sources = collectSources(result.files);
    store().setProject({ manifest, origin: 'drop', positions: null, sources });
    await finishWithLayout(manifest, 'drop', sources);
  } catch (error) {
    fail(error);
  }
}

export async function loadSnapshot(file: File) {
  try {
    store().setLoaderOpen(false);
    store().setStatus({ phase: 'loading', message: `Opening ${file.name}…`, progress: null });
    const manifest = parseSnapshot(await file.text());
    store().setProject({ manifest, origin: 'snapshot', positions: null, sources: null });
    await finishWithLayout(manifest, 'snapshot', null);
  } catch (error) {
    fail(error);
  }
}

/** Restores the last dropped project from IndexedDB. Resolves false when nothing is cached. */
export async function restoreLastProject(): Promise<boolean> {
  const cached = await loadLastProject();
  if (!cached) return false;
  store().setProject({
    manifest: cached.manifest,
    origin: 'cache',
    positions: cached.positions,
    sources: cached.sources,
  });
  if (cached.positions && cached.positions.length === cached.manifest.files.length * 3) {
    store().setStatus({
      phase: 'ready',
      message: `Restored ${cached.manifest.projectName}.`,
      progress: 1,
    });
  } else {
    await finishWithLayout(cached.manifest, 'cache', cached.sources);
  }
  return true;
}

export async function forgetAndLoadDemo() {
  await clearLastProject();
  await loadDemo();
}

/** Fetches demo sources on first use so the code preview works for the built-in snapshot. */
export async function ensureSources(): Promise<Record<string, string> | null> {
  const { sources, sourcesUrl } = store();
  if (sources) return sources;
  if (!sourcesUrl) return null;
  try {
    const response = await fetch(sourcesUrl);
    if (!response.ok) return null;
    const fetched = (await response.json()) as Record<string, string>;
    if (store().sourcesUrl === sourcesUrl) store().setSources(fetched);
    return fetched;
  } catch {
    return null;
  }
}
