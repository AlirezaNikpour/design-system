/** Minimal POSIX path helpers (no Node `path` dependency so the engine runs in browsers). */

export function normalizePath(input: string): string {
  const isAbsolute = input.startsWith('/');
  const parts: string[] = [];
  for (const segment of input.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (parts.length > 0 && parts[parts.length - 1] !== '..') parts.pop();
      else if (!isAbsolute) parts.push('..');
      continue;
    }
    parts.push(segment);
  }
  return parts.join('/');
}

export function dirname(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '.' : path.slice(0, idx) || '.';
}

export function basename(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? path : path.slice(idx + 1);
}

export function extname(path: string): string {
  const base = basename(path);
  const idx = base.lastIndexOf('.');
  if (idx <= 0) return '';
  return base.slice(idx).toLowerCase();
}

export function joinPath(...segments: string[]): string {
  return normalizePath(segments.filter((s) => s && s !== '.').join('/'));
}

/** Ensures project-relative POSIX form: forward slashes, no leading `./` or `/`. */
export function toProjectPath(input: string): string {
  return normalizePath(input.replace(/\\/g, '/'));
}

export function ancestorsOf(path: string): string[] {
  const parts = path.split('/');
  const dirs: string[] = [];
  for (let i = 1; i < parts.length; i += 1) dirs.push(parts.slice(0, i).join('/'));
  return dirs;
}
