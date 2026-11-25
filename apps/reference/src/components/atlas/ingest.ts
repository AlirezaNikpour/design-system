import { isBinaryPath, isIgnoredPath, MAX_TEXT_BYTES, type AtlasInputFile } from '@agency/atlas';
import { unzip, type Unzipped } from 'fflate';

export interface IngestProgress {
  read: number;
  total: number;
}

export interface IngestResult {
  name: string;
  files: AtlasInputFile[];
}

export type ProgressFn = (progress: IngestProgress) => void;

/** Hard cap so a stray drop of a home folder cannot freeze the tab. */
export const MAX_PROJECT_FILES = 15000;

interface PendingFile {
  path: string;
  size: number;
  read: () => Promise<string>;
}

const decoder = new TextDecoder('utf-8', { fatal: false });

function isReadable(path: string, size: number) {
  return !isBinaryPath(path) && size <= MAX_TEXT_BYTES;
}

/** Removes a single shared top-level folder (`my-repo/src/a.ts` → `src/a.ts`). */
function stripCommonRoot<T extends { path: string }>(
  items: T[],
): { root: string | null; items: T[] } {
  if (items.length === 0) return { root: null, items };
  const first = items[0]!.path.split('/')[0]!;
  const shared = items.every((item) => item.path.startsWith(`${first}/`));
  if (!shared) return { root: null, items };
  return {
    root: first,
    items: items.map((item) => ({ ...item, path: item.path.slice(first.length + 1) })),
  };
}

async function readAll(pending: PendingFile[], onProgress?: ProgressFn): Promise<AtlasInputFile[]> {
  const files: AtlasInputFile[] = new Array(pending.length);
  let read = 0;
  let cursor = 0;
  const total = pending.length;
  onProgress?.({ read, total });

  async function worker() {
    while (cursor < pending.length) {
      const index = cursor;
      cursor += 1;
      const item = pending[index]!;
      let content: string | null = null;
      if (isReadable(item.path, item.size)) {
        try {
          content = await item.read();
        } catch {
          content = null;
        }
      }
      files[index] = { path: item.path, size: item.size, content };
      read += 1;
      if (read % 25 === 0 || read === total) onProgress?.({ read, total });
    }
  }

  await Promise.all(Array.from({ length: Math.min(16, pending.length) }, worker));
  return files;
}

function guardSize(count: number) {
  if (count > MAX_PROJECT_FILES) {
    throw new Error(
      `That folder has more than ${MAX_PROJECT_FILES.toLocaleString('en-US')} files after ignoring dependencies. Drop the project root instead.`,
    );
  }
}

/* Drag and drop -------------------------------------------------------- */

/**
 * Captures dropped entries synchronously: `DataTransfer` items are only readable
 * during the drop event, so call this before awaiting anything.
 */
export function captureDrop(dataTransfer: DataTransfer): {
  entries: FileSystemEntry[];
  files: File[];
} {
  const entries: FileSystemEntry[] = [];
  const files: File[] = [];
  for (const item of Array.from(dataTransfer.items)) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry?.();
    if (entry) entries.push(entry);
    else {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (entries.length === 0 && files.length === 0) files.push(...Array.from(dataTransfer.files));
  return { entries, files };
}

function readDirectoryBatch(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject));
}

function entryFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

async function walkEntry(
  entry: FileSystemEntry,
  prefix: string,
  out: Array<{ path: string; entry: FileSystemFileEntry }>,
) {
  const path = prefix ? `${prefix}/${entry.name}` : entry.name;
  if (isIgnoredPath(path)) return;
  if (entry.isFile) {
    out.push({ path, entry: entry as FileSystemFileEntry });
    guardSize(out.length);
    return;
  }
  if (!entry.isDirectory) return;
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // readEntries returns results in batches (about 100 in Chromium) until an empty batch
  for (;;) {
    const batch = await readDirectoryBatch(reader);
    if (batch.length === 0) break;
    for (const child of batch) await walkEntry(child, path, out);
  }
}

export async function ingestEntries(
  entries: FileSystemEntry[],
  onProgress?: ProgressFn,
): Promise<IngestResult> {
  const found: Array<{ path: string; entry: FileSystemFileEntry }> = [];
  for (const entry of entries) await walkEntry(entry, '', found);
  const { root, items } = stripCommonRoot(found);
  const pending: PendingFile[] = [];
  for (const item of items) {
    const file = await entryFile(item.entry);
    pending.push({ path: item.path, size: file.size, read: () => file.text() });
  }
  const name = root ?? (entries.length === 1 ? entries[0]!.name : 'dropped-project');
  return { name, files: await readAll(pending, onProgress) };
}

/* Folder picker (`<input webkitdirectory>`) ----------------------------- */

export async function ingestFileList(
  list: FileList | File[],
  onProgress?: ProgressFn,
): Promise<IngestResult> {
  const all = Array.from(list).map((file) => ({
    path: (file.webkitRelativePath || file.name).replace(/\\/g, '/'),
    file,
  }));
  const kept = all.filter((item) => !isIgnoredPath(item.path));
  guardSize(kept.length);
  const { root, items } = stripCommonRoot(kept);
  const pending = items.map<PendingFile>((item) => ({
    path: item.path,
    size: item.file.size,
    read: () => item.file.text(),
  }));
  return { name: root ?? 'selected-project', files: await readAll(pending, onProgress) };
}

/* ZIP ---------------------------------------------------------------- */

function unzipAsync(data: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => {
    unzip(
      data,
      {
        // Skip dependencies and build output before inflating them
        filter: (file) => !file.name.endsWith('/') && !isIgnoredPath(file.name.replace(/\\/g, '/')),
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
}

export async function ingestZip(file: File, onProgress?: ProgressFn): Promise<IngestResult> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const unzipped = await unzipAsync(buffer);
  const entries = Object.entries(unzipped).map(([path, bytes]) => ({
    path: path.replace(/\\/g, '/'),
    bytes,
  }));
  guardSize(entries.length);
  const { root, items } = stripCommonRoot(entries);
  const pending = items.map<PendingFile>((item) => ({
    path: item.path,
    size: item.bytes.byteLength,
    read: async () => decoder.decode(item.bytes),
  }));
  const name = root ?? file.name.replace(/\.zip$/i, '');
  return { name, files: await readAll(pending, onProgress) };
}

export function isZipFile(file: File) {
  return (
    /\.zip$/i.test(file.name) ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed'
  );
}

export function isJsonFile(file: File) {
  return /\.json$/i.test(file.name) || file.type === 'application/json';
}
