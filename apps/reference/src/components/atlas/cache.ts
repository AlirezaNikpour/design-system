import type { AtlasManifest } from '@agency/atlas';
import type { GithubProjectMeta } from '../../lib/atlas/types';

const DB_NAME = 'agency-atlas';
const STORE = 'projects';
const LAST_KEY = 'last';

export interface CachedProject {
  manifest: AtlasManifest;
  sources: Record<string, string> | null;
  positions: Float32Array | null;
  savedAt: string;
  /** Present when the cached map was downloaded from a granted GitHub project. */
  githubProject?: GithubProjectMeta | null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
  } finally {
    db.close();
  }
}

/** Remembers the last dropped project (manifest, sources, layout) on this device only. */
export async function saveLastProject(project: CachedProject): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.put(project, LAST_KEY));
  } catch {
    // Quota or private mode: caching is a convenience, never a requirement
  }
}

export async function loadLastProject(): Promise<CachedProject | null> {
  try {
    const value = await withStore<CachedProject | undefined>('readonly', (store) =>
      store.get(LAST_KEY),
    );
    return value && value.manifest?.schemaVersion === 1 ? value : null;
  } catch {
    return null;
  }
}

export async function clearLastProject(): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(LAST_KEY));
  } catch {
    // Nothing cached
  }
}
