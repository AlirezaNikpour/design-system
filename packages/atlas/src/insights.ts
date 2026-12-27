import { deployPlan } from './deployment.ts';
import { explainFile } from './explain.ts';
import { buildFolders } from './folders.ts';
import { computeMetrics } from './metrics.ts';
import { ROLE_META } from './roles.ts';
import { detectProjectProfile } from './kind.ts';
import { buildPerspectives } from './perspectives.ts';
import { buildStory, tuneStoryForProfile } from './story.ts';
import type {
  AtlasEdge,
  AtlasFile,
  AtlasHotspotCandidate,
  AtlasInsights,
  AtlasManifest,
  AtlasMetrics,
  AtlasRole,
  AtlasRuntimeFlow,
  AtlasRuntimeFlowStep,
  AtlasSafetyCategory,
  AtlasSafetyGuard,
  AtlasSafetyOverlay,
  AtlasSystemEdge,
  AtlasSystemKind,
  AtlasSystemMap,
  AtlasSystemNode,
} from './types.ts';

const NOISE_DIR_RE =
  /(^|\/)(\.uv-cache|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.tox|\.nox|\.eggs|htmlcov|\.hypothesis|\.ipynb_checkpoints|\.parcel-cache|\.vite|\.rollup\.cache|\.eslintcache|\.stylelintcache)(\/|$)/i;

/** Only at the project root: `src/logs/` or `app/tmp/` can be real source code. */
const NOISE_ROOT_RE = /^(backups|logs|\.logs|tmp|\.tmp)\//i;

const NOISE_DATA_RE =
  /^data\/(workspace\/outputs|cache|comfy-runtime|backups|logs)(\/|$)|^data\/.*\.(log|pid|bak[-\w]*|wav|mp4|png|jpg|jpeg)$/i;

const NOISE_FILE_RE = /(^|\/)(uv\.lock|.*\.egg-info(\/.*)?|.*\.bak(?:[-.\w]*)?)$/i;

/** True when a path is a cache, backup, log, or generated runtime artifact rather than project source. */
export function isNoisePath(path: string): boolean {
  return (
    NOISE_DIR_RE.test(path) ||
    NOISE_ROOT_RE.test(path) ||
    NOISE_DATA_RE.test(path) ||
    NOISE_FILE_RE.test(path)
  );
}

/**
 * Returns a cleaned view of a manifest with caches, backups, logs, and generated runtime outputs
 * removed, and edges/metrics/insights recomputed on the remaining project files.
 */
export function filterCleanManifest(manifest: AtlasManifest): AtlasManifest {
  const cleanFiles = manifest.files.filter((f) => !isNoisePath(f.path));
  const noiseCount = manifest.files.length - cleanFiles.length;
  if (noiseCount === 0) {
    return manifest.insights ? manifest : { ...manifest, insights: deriveInsights(manifest) };
  }

  const kept = new Set(cleanFiles.map((f) => f.path));
  const edges = manifest.edges.filter((e) => kept.has(e.from) && kept.has(e.to));
  const importsBy = new Map<string, string[]>();
  const dependentsBy = new Map<string, string[]>();
  for (const edge of edges) {
    const imp = importsBy.get(edge.from) ?? [];
    imp.push(edge.to);
    importsBy.set(edge.from, imp);
    const dep = dependentsBy.get(edge.to) ?? [];
    dep.push(edge.from);
    dependentsBy.set(edge.to, dep);
  }

  const files: AtlasFile[] = cleanFiles.map((f) => ({
    ...f,
    ...(f.observations && {
      observations: f.observations.filter((step) => !step.path || kept.has(step.path)),
    }),
    imports: [...new Set(importsBy.get(f.path) ?? [])].sort(),
    dependents: [...new Set(dependentsBy.get(f.path) ?? [])].sort(),
  }));

  const fileIndex = new Map(files.map((f) => [f.path, f]));
  const scripts = Object.fromEntries(
    manifest.scripts
      .filter((script) => !script.runner || script.runner === 'npm')
      .map((script) => [script.name, script.command]),
  );
  const deploymentPaths = new Set(manifest.deployment?.targets.flatMap((target) => target.files));
  for (const file of files) {
    if (!deploymentPaths.has(file.path)) Object.assign(file, explainFile(file, fileIndex, scripts));
  }

  const descriptions = new Map(manifest.folders.map((f) => [f.path, f.description]));
  const rootName = manifest.folders.find((f) => f.path === '.')?.name ?? manifest.projectName;
  const folders = buildFolders(files, rootName, (path) => descriptions.get(path) ?? null);

  const roleCounts = new Map<AtlasRole, number>();
  for (const f of files) roleCounts.set(f.role, (roleCounts.get(f.role) ?? 0) + 1);
  const roles = [...roleCounts.entries()]
    .map(([role, count]) => ({ role, label: ROLE_META[role].label, count }))
    .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role));

  const langCounts = new Map<string, number>();
  for (const f of files) {
    const key = f.ext || '(none)';
    langCounts.set(key, (langCounts.get(key) ?? 0) + 1);
  }
  const languages = [...langCounts.entries()]
    .map(([ext, count]) => ({ ext, count }))
    .sort((a, b) => b.count - a.count || a.ext.localeCompare(b.ext));

  const metrics = computeMetrics(files, edges);
  const flowStages = manifest.flow.stages
    .map((stage) => ({ ...stage, files: stage.files.filter((p) => kept.has(p)) }))
    .filter((stage) => stage.files.length > 0);

  const targets = (manifest.deployment?.targets ?? [])
    .map((target) => ({ ...target, files: target.files.filter((p) => kept.has(p)) }))
    .filter((target) => target.files.length > 0);
  const deployment = manifest.deployment && { targets, plan: deployPlan(targets) };

  // File contents are gone by now, so keep a headline and summary that came from the README
  const rebuilt = buildStory({
    projectName: manifest.projectName,
    description: null,
    files,
    folders,
    stack: manifest.stack,
    metrics,
    contents: new Map(),
    deployment,
  });
  const summaryWasGenerated = manifest.story.facts[0]?.endsWith(manifest.story.summary) ?? false;
  const story = {
    ...rebuilt,
    headline: manifest.story.headline,
    summary: summaryWasGenerated ? rebuilt.summary : manifest.story.summary,
  };

  const cleaned: AtlasManifest = {
    ...manifest,
    totalFiles: files.length,
    totalEdges: edges.length,
    totalLines: files.reduce((sum, f) => sum + f.lines, 0),
    skippedCount: manifest.skippedCount + noiseCount,
    languages,
    roles,
    files,
    folders,
    edges,
    metrics,
    story,
    ...(deployment ? { deployment } : {}),
    flow: {
      ...manifest.flow,
      stages: flowStages,
      chain: flowStages.map((s) => s.label).join(' → '),
    },
  };
  const insights = {
    ...deriveInsights(cleaned),
    noiseCount,
  };
  cleaned.insights = insights;
  if (insights.profile) cleaned.story = tuneStoryForProfile(cleaned.story, insights.profile, files);
  return cleaned;
}

const GUARD_PATTERNS: Array<[RegExp, AtlasSafetyCategory]> = [
  [/(^|\/)(approval|approvals|emergency_stop|kill_switch|confirm)/i, 'approval'],
  [
    /(^|\/)(security|path_guard|guard|guards|sanitizer|sanitize|http_security|firewall|policy|csrf|rate_limit)/i,
    'guard',
  ],
  [/(^|\/)(auth|login|session|jwt|oauth|rbac|permission|permissions)/i, 'auth'],
  [/(^|\/)(audit|telemetry)/i, 'audit'],
];

function classifyGuard(path: string): AtlasSafetyCategory | null {
  for (const [re, category] of GUARD_PATTERNS) {
    if (re.test(path)) return category;
  }
  return null;
}

function isCodeFile(file: AtlasFile): boolean {
  return (
    file.role !== 'test' &&
    file.role !== 'doc' &&
    file.role !== 'asset' &&
    file.role !== 'style' &&
    file.role !== 'other'
  );
}

export function buildSafetyOverlay(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasSafetyOverlay {
  const codeFiles = files.filter((f) => isCodeFile(f) && !isNoisePath(f.path));
  const codeSet = new Set(codeFiles.map((f) => f.path));

  const guards: AtlasSafetyGuard[] = [];
  const guardSet = new Set<string>();
  for (const f of codeFiles) {
    const category = classifyGuard(f.path);
    if (!category) continue;
    guardSet.add(f.path);
    const deps = f.dependents.filter((d) => codeSet.has(d)).length;
    guards.push({ path: f.path, category, dependents: deps });
  }
  guards.sort((a, b) => b.dependents - a.dependents || a.path.localeCompare(b.path));

  const protectedSet = new Set<string>();
  for (const edge of edges) {
    if (codeSet.has(edge.from) && guardSet.has(edge.to)) {
      protectedSet.add(edge.from);
    }
  }

  const unprotectedEntries: string[] = [];
  for (const f of codeFiles) {
    if (guardSet.has(f.path) || protectedSet.has(f.path)) continue;
    const isActionEntry =
      f.role === 'api' || /(^|\/)(tools|routes|controllers|handlers|workers)\//i.test(f.path);
    if (isActionEntry && f.lines >= 20) {
      unprotectedEntries.push(f.path);
    }
  }

  return {
    guards,
    protectedPaths: [...protectedSet].sort(),
    unprotectedEntries: unprotectedEntries.sort().slice(0, 12),
  };
}

function systemKeyFor(file: AtlasFile): string | null {
  if (isNoisePath(file.path) || file.role === 'test' || file.role === 'doc') return null;
  const parts = file.path.split('/');
  if (parts.length === 1) return 'root';
  const head = parts[0] ?? 'root';
  const containers = new Set([
    'apps',
    'packages',
    'services',
    'libs',
    'modules',
    'crates',
    'backend',
    'frontend',
    'server',
    'client',
    'mobile',
    'web',
    'src',
    'lib',
    'app',
    'internal',
    'pkg',
    'cmd',
    'source',
  ]);
  if (parts.length >= 3 && containers.has(head)) return `${head}/${parts[1]}`;
  return head;
}

function classifySystemKind(key: string, files: readonly AtlasFile[]): AtlasSystemKind {
  const lower = key.toLowerCase();
  if (/(security|auth|approval)/.test(lower)) return 'security';
  if (/(llm|ai|voice|gpu|ml|model|agent)/.test(lower)) return 'ai';
  if (/(database|db|memory|store|storage|schema|content|data)/.test(lower)) return 'data';
  if (/(api|route|server|endpoint)/.test(lower)) return 'api';
  if (/(frontend|ui|pages|components|views|screens|widgets|styles|tokens)/.test(lower)) return 'ui';
  if (/(tools|scripts|cli|scheduler|jobs|workers)/.test(lower)) return 'tooling';
  if (/(services|core|lib|domain|engine)/.test(lower)) return 'service';
  if (/(infra|deploy|ci|docker|k8s|terraform)/.test(lower)) return 'infra';
  const roleCounts = new Map<AtlasRole, number>();
  for (const f of files) roleCounts.set(f.role, (roleCounts.get(f.role) ?? 0) + 1);
  if ((roleCounts.get('api') ?? 0) > 0) return 'api';
  if (
    (roleCounts.get('route') ?? 0) +
      (roleCounts.get('component') ?? 0) +
      (roleCounts.get('ui') ?? 0) >
    0
  ) {
    return 'ui';
  }
  return 'other';
}

function labelForSystem(key: string): string {
  if (key === 'root') return 'Root config';
  const parts = key.split('/');
  const tail = parts[parts.length - 1] ?? key;
  const formatted = tail
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(api|llm|gpu|ai|ui|db|cli)\b/gi, (word) => word.toUpperCase());
  if (parts.length > 1 && (parts[0] === 'frontend' || parts[0] === 'backend')) {
    return `${parts[0] === 'frontend' ? 'UI' : 'Backend'}: ${formatted}`;
  }
  return formatted;
}

export function buildSystemMap(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasSystemMap {
  const groups = new Map<string, AtlasFile[]>();
  const fileToSystem = new Map<string, string>();

  for (const file of files) {
    const key = systemKeyFor(file);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(file);
    groups.set(key, list);
    fileToSystem.set(file.path, key);
  }

  const nodes: AtlasSystemNode[] = [...groups.entries()]
    .map(([id, groupFiles]) => ({
      id,
      label: labelForSystem(id),
      kind: classifySystemKind(id, groupFiles),
      files: groupFiles.map((f) => f.path).sort(),
      totalLines: groupFiles.reduce((sum, f) => sum + f.lines, 0),
      entryPoints: groupFiles
        .filter(
          (f) => f.role === 'api' || f.role === 'route' || /main\.|index\.|app\./i.test(f.name),
        )
        .map((f) => f.path)
        .slice(0, 4),
    }))
    .sort((a, b) => b.totalLines - a.totalLines || b.files.length - a.files.length);

  const edgeMap = new Map<string, AtlasSystemEdge>();
  for (const edge of edges) {
    const from = fileToSystem.get(edge.from);
    const to = fileToSystem.get(edge.to);
    if (!from || !to || from === to) continue;
    const kind = edge.kind === 'http' ? 'http' : edge.kind === 'route' ? 'route' : 'import';
    const key = `${from}\u0000${to}\u0000${kind}`;
    const existing = edgeMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      edgeMap.set(key, { from, to, count: 1, kind });
    }
  }

  const systemEdges = [...edgeMap.values()].sort((a, b) => b.count - a.count);
  return { nodes, edges: systemEdges };
}

export function buildRuntimeFlows(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  systems: AtlasSystemMap,
  safety: AtlasSafetyOverlay,
): AtlasRuntimeFlow[] {
  const fileByPath = new Map(files.map((f) => [f.path, f]));
  const protectedSet = new Set(safety.protectedPaths);
  const guardSet = new Set(safety.guards.map((g) => g.path));
  const systemByFile = new Map<string, AtlasSystemNode>();
  for (const node of systems.nodes) {
    for (const p of node.files) systemByFile.set(p, node);
  }

  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const list = outgoing.get(edge.from) ?? [];
    list.push(edge.to);
    outgoing.set(edge.from, list);
  }

  // Pick up to 5 distinct entry-point files from UI/API/voice/tooling subsystems to trace end-to-end flows.
  const candidates = files
    .filter((f) => {
      if (isNoisePath(f.path) || !isCodeFile(f)) return false;
      const sys = systemByFile.get(f.path);
      if (!sys) return false;
      if (sys.kind === 'api' || sys.kind === 'ui') return f.imports.length > 0 || f.role === 'api';
      if (/(voice|studio|scheduler|conversation|registry)/i.test(f.path))
        return f.imports.length >= 2;
      return false;
    })
    .sort((a, b) => {
      const aScore =
        (a.role === 'api' ? 50 : 0) + a.imports.length * 3 + Math.min(a.lines / 50, 20);
      const bScore =
        (b.role === 'api' ? 50 : 0) + b.imports.length * 3 + Math.min(b.lines / 50, 20);
      return bScore - aScore;
    });

  const flows: AtlasRuntimeFlow[] = [];
  const seenSignatures = new Set<string>();

  for (const entry of candidates) {
    if (flows.length >= 5) break;
    const entrySys = systemByFile.get(entry.path);
    if (!entrySys) continue;

    // BFS up to depth 3 across subsystems
    const stepOrder: string[] = [entrySys.id];
    const stepFiles = new Map<string, Set<string>>([[entrySys.id, new Set([entry.path])]]);
    const queue: Array<{ path: string; depth: number }> = [{ path: entry.path, depth: 0 }];
    const visited = new Set<string>([entry.path]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.depth >= 3) continue;
      for (const next of outgoing.get(current.path) ?? []) {
        if (visited.has(next)) continue;
        const nextFile = fileByPath.get(next);
        const nextSys = systemByFile.get(next);
        if (!nextFile || !nextSys || !isCodeFile(nextFile)) continue;
        visited.add(next);
        if (!stepFiles.has(nextSys.id)) {
          if (stepOrder.length >= 6) continue;
          stepOrder.push(nextSys.id);
          stepFiles.set(nextSys.id, new Set());
        }
        stepFiles.get(nextSys.id)!.add(next);
        queue.push({ path: next, depth: current.depth + 1 });
      }
    }

    if (stepOrder.length < 2) continue;
    const signature = stepOrder.join('>');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);

    const steps: AtlasRuntimeFlowStep[] = stepOrder.map((sysId, idx) => {
      const sys = systems.nodes.find((n) => n.id === sysId)!;
      const stepFileList = [...(stepFiles.get(sysId) ?? [])].sort();
      const safetyGated = stepFileList.some((p) => protectedSet.has(p) || guardSet.has(p));
      return {
        id: `${flows.length}-${idx}-${sysId}`,
        label: sys.label,
        subsystem: sysId,
        files: stepFileList,
        safetyGated,
      };
    });

    const titleStem = entry.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    const label = `${titleStem.replace(/\b\w/g, (c) => c.toUpperCase())} flow`;
    flows.push({
      id: `flow-${flows.length}-${entry.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`,
      label,
      description: `Starts at ${entry.path} and crosses ${steps.length} subsystems.`,
      steps,
    });
  }

  // Entry files in different folders often share a name, such as two `app` files
  const labels = flows.map((flow) => flow.label);
  for (const flow of flows) {
    if (labels.filter((label) => label === flow.label).length > 1)
      flow.label = `${flow.label} (${flow.steps[0]?.label})`;
  }
  return flows;
}

export function buildHotspots(
  files: readonly AtlasFile[],
  metrics: AtlasMetrics,
): AtlasHotspotCandidate[] {
  const cycleSet = new Set(metrics.cycles.flat());
  const candidates: AtlasHotspotCandidate[] = [];

  for (const f of files) {
    if (isNoisePath(f.path) || !isCodeFile(f)) continue;
    const reasons: string[] = [];
    let score = 0;

    if (f.lines >= 500) {
      reasons.push(`${f.lines.toLocaleString()} lines — consider splitting`);
      score += Math.min(f.lines / 100, 40);
    }
    if (f.dependents.length >= 8) {
      reasons.push(`Imported by ${f.dependents.length} files — high blast radius`);
      score += f.dependents.length * 1.5;
    }
    const inCycle = cycleSet.has(f.path);
    if (inCycle) {
      reasons.push('Part of a circular import loop');
      score += 18;
    }

    if (reasons.length > 0) {
      candidates.push({
        path: f.path,
        lines: f.lines,
        dependents: f.dependents.length,
        inCycle,
        score: Math.round(score),
        reasons,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score || b.lines - a.lines).slice(0, 12);
}

/** Computes system map, runtime flows, safety overlay, and hotspot candidates for any manifest. */
export function deriveInsights(manifest: AtlasManifest): AtlasInsights {
  const noiseCount = manifest.files.filter((f) => isNoisePath(f.path)).length;
  const systems = buildSystemMap(manifest.files, manifest.edges);
  const safety = buildSafetyOverlay(manifest.files, manifest.edges);
  const runtimeFlows = buildRuntimeFlows(manifest.files, manifest.edges, systems, safety);
  const hotspots = buildHotspots(manifest.files, manifest.metrics);
  const profile = detectProjectProfile(manifest.files, manifest.stack);
  const perspectives = buildPerspectives({
    files: manifest.files,
    edges: manifest.edges,
    systems,
    hotspots,
    safety,
    cycles: manifest.metrics.cycles,
    deploymentFiles: manifest.deployment?.targets.flatMap((target) => target.files) ?? [],
    deploymentTargets: manifest.deployment?.targets ?? [],
    profile,
  });
  return {
    systems,
    runtimeFlows,
    safety,
    hotspots,
    noiseCount,
    profile,
    perspectives,
  };
}
