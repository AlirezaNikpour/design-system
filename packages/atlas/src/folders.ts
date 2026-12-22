import { explainFolder } from './explain.ts';
import { ancestorsOf, basename, dirname } from './paths.ts';
import type { AtlasFile, AtlasFolder, AtlasRole } from './types.ts';

/** Aggregates every ancestor directory of the files, plus the project root. */
export function buildFolders(
  files: readonly AtlasFile[],
  rootName: string,
  descriptionOf: (path: string) => string | null,
): AtlasFolder[] {
  const folderStats = new Map<
    string,
    { fileCount: number; totalLines: number; roles: Map<AtlasRole, number> }
  >();
  const touch = (dir: string, file: AtlasFile) => {
    let stats = folderStats.get(dir);
    if (!stats) {
      stats = { fileCount: 0, totalLines: 0, roles: new Map() };
      folderStats.set(dir, stats);
    }
    stats.fileCount += 1;
    stats.totalLines += file.lines;
    stats.roles.set(file.role, (stats.roles.get(file.role) ?? 0) + 1);
  };
  for (const file of files) {
    touch('.', file);
    for (const dir of ancestorsOf(file.path)) touch(dir, file);
  }

  return [...folderStats.entries()]
    .sort(([a], [b]) => (a === '.' ? -1 : b === '.' ? 1 : a.localeCompare(b)))
    .map(([path, stats]) => {
      let dominantRole: AtlasRole = 'other';
      let best = -1;
      for (const [role, count] of stats.roles) {
        if (count > best) {
          best = count;
          dominantRole = role;
        }
      }
      const folder: AtlasFolder = {
        path,
        name: path === '.' ? rootName : basename(path),
        parent: path === '.' ? null : path.includes('/') ? dirname(path) : '.',
        depth: path === '.' ? 0 : path.split('/').length,
        fileCount: stats.fileCount,
        totalLines: stats.totalLines,
        dominantRole,
        description: descriptionOf(path),
        explanation: '',
      };
      folder.explanation = explainFolder(folder, stats.roles);
      return folder;
    });
}
