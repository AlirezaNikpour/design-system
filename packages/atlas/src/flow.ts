import { ROLE_META } from './roles.ts';
import { markdownToPlain } from './text.ts';
import type { AtlasFile, AtlasFlow, AtlasFlowStage, AtlasRole } from './types.ts';

const KEYWORD_ROLES: Array<[RegExp, AtlasRole[]]> = [
  [/\bcontent|collection|markdown|cms|data\s*files?\b/i, ['content']],
  [/\bschema|contract|validat/i, ['schema']],
  [/\blib\b|loader|adapter|helper|util|fetch|service|store/i, ['lib']],
  [/\broute|page|url\b/i, ['route']],
  [/\bendpoint|api\b|server/i, ['api']],
  [/\blayout/i, ['layout']],
  [/\btemplate/i, ['template']],
  [/\bsection/i, ['section']],
  [/\bblock/i, ['block']],
  [/\bui\b|primitive|media|form|atom|component/i, ['ui', 'component']],
  [/\btoken|theme|style|css/i, ['tokens', 'style']],
];

const ARROW_SPLIT_RE = /\s*(?:→|⟶|->|=>|➜|➔)\s*/;

interface ChainCandidate {
  sourcePath: string;
  segments: string[];
  score: number;
}

function cleanSegment(segment: string): string {
  return markdownToPlain(segment.replace(/^[`*_\s]+|[`*_\s.,;:]+$/g, ''))
    .replace(/^\d+[.)]\s+/, '')
    .trim();
}

function findDocChains(
  files: readonly AtlasFile[],
  contents: Map<string, string | null>,
): ChainCandidate[] {
  const candidates: ChainCandidate[] = [];
  const docs = files.filter((f) => f.role === 'doc' && /\.mdx?$/.test(f.path));
  for (const doc of docs) {
    const content = contents.get(doc.path);
    if (!content) continue;
    for (const rawLine of content.split(/\r?\n/)) {
      if (!ARROW_SPLIT_RE.test(rawLine)) continue;
      // Prefer the backticked portion when present: `a → b → c`
      const ticked = rawLine.match(/`([^`]*(?:→|->|=>)[^`]*)`/);
      const line = ticked?.[1] ?? rawLine.replace(/^[\s>*\-#|]+/, '');
      const segments = line.split(ARROW_SPLIT_RE).map(cleanSegment).filter(Boolean);
      if (segments.length < 3 || segments.length > 10) continue;
      if (segments.some((s) => s.length > 48)) continue;
      // Stage names are short labels; a long phrase is a sentence, not a stage.
      if (segments.some((s) => s.split(/\s+/).length > 4)) continue;
      const matchedRoles = segments.filter(
        (s) => KEYWORD_ROLES.some(([re]) => re.test(s)) || s.includes('/'),
      );
      if (matchedRoles.length < Math.ceil(segments.length * 0.6)) continue;
      let score = segments.length + matchedRoles.length;
      if (/architecture|structure|overview|readme/i.test(doc.path)) score += 4;
      if (ticked) score += 2;
      candidates.push({ sourcePath: doc.path, segments, score });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'stage'
  );
}

function stageForSegment(
  segment: string,
  files: readonly AtlasFile[],
  index: number,
): AtlasFlowStage {
  const pathMatch =
    segment.includes('/') || /\.[a-z]{2,5}$/.test(segment)
      ? files.find(
          (f) => f.path === segment || f.path.endsWith(`/${segment}`) || f.path.endsWith(segment),
        )
      : undefined;

  if (pathMatch) {
    return {
      id: `${index}-${slug(segment)}`,
      label: segment.split('/').pop() ?? segment,
      description: `${pathMatch.path}: ${pathMatch.summary}`,
      roles: [pathMatch.role],
      files: [pathMatch.path],
    };
  }

  const roles = new Set<AtlasRole>();
  for (const [re, mapped] of KEYWORD_ROLES) {
    if (re.test(segment)) mapped.forEach((r) => roles.add(r));
  }
  const roleList = [...roles];
  const stageFiles = files.filter((f) => roles.has(f.role)).map((f) => f.path);
  const primary = roleList[0];
  return {
    id: `${index}-${slug(segment)}`,
    label: segment,
    description: primary ? ROLE_META[primary].description : 'Stage described in the project docs.',
    roles: roleList,
    files: stageFiles,
  };
}

export function detectFlow(
  files: readonly AtlasFile[],
  contents: Map<string, string | null>,
): AtlasFlow {
  for (const chain of findDocChains(files, contents)) {
    const stages = chain.segments.map((segment, i) => stageForSegment(segment, files, i));
    // A path-based stage should not double-count its file in keyword stages
    const pinned = new Set(
      stages.filter((s) => s.files.length === 1 && s.label.includes('.')).flatMap((s) => s.files),
    );
    for (const stage of stages) {
      if (stage.files.length > 1) stage.files = stage.files.filter((f) => !pinned.has(f));
    }
    // A chain only describes the project when every stage points at real files.
    // Otherwise it is prose from an unrelated doc, so try the next candidate.
    if (stages.some((s) => s.files.length === 0)) continue;
    return {
      source: 'docs',
      sourcePath: chain.sourcePath,
      chain: chain.segments.join(' → '),
      stages,
    };
  }

  const counts = new Map<AtlasRole, number>();
  for (const file of files) counts.set(file.role, (counts.get(file.role) ?? 0) + 1);
  const ordered = (Object.keys(ROLE_META) as AtlasRole[])
    .filter((role) => ROLE_META[role].flowOrder !== null && (counts.get(role) ?? 0) > 0)
    .sort((a, b) => (ROLE_META[a].flowOrder ?? 0) - (ROLE_META[b].flowOrder ?? 0));

  const stages: AtlasFlowStage[] = ordered.map((role, i) => ({
    id: `${i}-${role}`,
    label: ROLE_META[role].label,
    description: ROLE_META[role].description,
    roles: [role],
    files: files.filter((f) => f.role === role).map((f) => f.path),
  }));

  return {
    source: 'inferred',
    sourcePath: null,
    chain: stages.map((s) => s.label).join(' → '),
    stages,
  };
}
