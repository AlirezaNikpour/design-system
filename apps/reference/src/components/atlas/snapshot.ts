import type { AtlasManifest } from '@agency/atlas';

const FORMAT = 'agency-atlas-snapshot';

interface SnapshotFile {
  format: typeof FORMAT;
  version: 1;
  exportedAt: string;
  manifest: AtlasManifest;
}

/** Downloads the analysis without any source code, so it is safe to share. */
export function exportSnapshot(manifest: AtlasManifest) {
  const payload: SnapshotFile = {
    format: FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    manifest,
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${manifest.projectName.replace(/[^\w.-]+/g, '-') || 'project'}.atlas.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isManifest(value: unknown): value is AtlasManifest {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AtlasManifest>;
  return (
    candidate.schemaVersion === 1 &&
    Array.isArray(candidate.files) &&
    Array.isArray(candidate.edges) &&
    Array.isArray(candidate.folders) &&
    typeof candidate.projectName === 'string'
  );
}

/** Accepts an exported snapshot file or a raw manifest (such as structure.json). */
export function parseSnapshot(text: string): AtlasManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const manifest =
    (parsed as Partial<SnapshotFile>)?.format === FORMAT
      ? (parsed as SnapshotFile).manifest
      : parsed;
  if (!isManifest(manifest)) throw new Error('That JSON is not an Atlas snapshot.');
  return manifest;
}
