import type { AtlasEdge, AtlasFile, AtlasMetrics } from './types.ts';

const ENTRY_ROLES = new Set([
  'route',
  'api',
  'config',
  'test',
  'script',
  'doc',
  'content',
  'ci',
  'asset',
  'data',
  'other',
]);
const CODE_EXT_RE =
  /\.(?:[cm]?[jt]sx?|astro|vue|svelte|php|dart|py|go|rb|rs|java|kt|kts|cs|swift)$/;
/** Framework convention files: the runtime loads them, so nothing imports them. */
const FRAMEWORK_CONVENTION_RE =
  /(^|\/)app\/.*(?:layout|loading|error|not-found|global-error|template|default)\.[jt]sx?$|(^|\/)(?:instrumentation|middleware)\.[jt]s$|(^|\/)routes\/.+\.php$|(^|\/)lib\/main\.dart$|(^|\/)manage\.py$|(^|\/)config\/routes\.rb$|(^|\/)src\/main\.rs$/;

/** Tarjan's strongly connected components; returns components with more than one node. */
export function findCycles(
  nodes: readonly string[],
  edges: readonly AtlasEdge[],
  limit = 20,
): string[][] {
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node, []);
  for (const edge of edges) {
    if (edge.kind !== 'import') continue;
    adjacency.get(edge.from)?.push(edge.to);
  }

  let index = 0;
  const indices = new Map<string, number>();
  const lowlinks = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const result: string[][] = [];

  // Iterative Tarjan to avoid recursion limits on large projects
  for (const start of nodes) {
    if (indices.has(start)) continue;
    const work: Array<{ node: string; childIdx: number }> = [{ node: start, childIdx: 0 }];
    indices.set(start, index);
    lowlinks.set(start, index);
    index += 1;
    stack.push(start);
    onStack.add(start);

    while (work.length > 0) {
      const frame = work[work.length - 1] as { node: string; childIdx: number };
      const children = adjacency.get(frame.node) ?? [];
      if (frame.childIdx < children.length) {
        const child = children[frame.childIdx] as string;
        frame.childIdx += 1;
        if (!indices.has(child)) {
          indices.set(child, index);
          lowlinks.set(child, index);
          index += 1;
          stack.push(child);
          onStack.add(child);
          work.push({ node: child, childIdx: 0 });
        } else if (onStack.has(child)) {
          lowlinks.set(
            frame.node,
            Math.min(lowlinks.get(frame.node) ?? 0, indices.get(child) ?? 0),
          );
        }
        continue;
      }

      if (lowlinks.get(frame.node) === indices.get(frame.node)) {
        const component: string[] = [];
        let member: string | undefined;
        do {
          member = stack.pop();
          if (member === undefined) break;
          onStack.delete(member);
          component.push(member);
        } while (member !== frame.node);
        if (component.length > 1) result.push(component.sort());
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) {
        lowlinks.set(
          parent.node,
          Math.min(lowlinks.get(parent.node) ?? 0, lowlinks.get(frame.node) ?? 0),
        );
      }
    }
  }

  return result.sort((a, b) => b.length - a.length).slice(0, limit);
}

export function computeMetrics(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  /** Files run directly by package.json scripts (e.g. `tsx src/db/migrate.ts`). */
  scriptEntries: ReadonlySet<string> = new Set(),
): AtlasMetrics {
  const hotspots = files
    .filter((f) => f.dependents.length > 0)
    .sort((a, b) => b.dependents.length - a.dependents.length || a.path.localeCompare(b.path))
    .slice(0, 12)
    .map((f) => ({ path: f.path, dependents: f.dependents.length }));

  const largest = files
    .filter((f) => f.hasContent && f.role !== 'asset' && !f.path.endsWith('.json'))
    .sort((a, b) => b.lines - a.lines || a.path.localeCompare(b.path))
    .slice(0, 12)
    .map((f) => ({ path: f.path, lines: f.lines }));

  const orphans = files
    .filter(
      (f) =>
        CODE_EXT_RE.test(f.path) &&
        f.dependents.length === 0 &&
        !ENTRY_ROLES.has(f.role) &&
        !scriptEntries.has(f.path) &&
        !FRAMEWORK_CONVENTION_RE.test(f.path) &&
        !/(^|\/)(env\.d\.ts|index\.[jt]s|middleware\.[jt]s|content\.config\.[cm]?[jt]s)$/.test(
          f.path,
        ) &&
        !/\.(story|stories)\.[jt]sx?$/.test(f.path) &&
        !f.path.endsWith('.d.ts'),
    )
    .map((f) => f.path)
    .sort();

  const entryPoints = files
    .filter((f) => f.role === 'route' || f.role === 'api')
    .map((f) => f.path)
    .sort();

  return {
    hotspots,
    largest,
    orphans,
    cycles: findCycles(
      files.map((f) => f.path),
      edges,
    ),
    entryPoints,
  };
}
