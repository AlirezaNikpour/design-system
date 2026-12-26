import { languageOf } from './lenses.ts';
import type {
  AtlasEdge,
  AtlasFile,
  AtlasPerspective,
  AtlasPerspectiveEdge,
  AtlasPerspectiveNode,
  AtlasProjectProfile,
} from './types.ts';

function groupEdges(
  edges: readonly AtlasEdge[],
  groupOf: (path: string) => string | undefined,
): AtlasPerspectiveEdge[] {
  const counts = new Map<string, AtlasPerspectiveEdge>();
  for (const edge of edges) {
    const from = groupOf(edge.from);
    const to = groupOf(edge.to);
    if (!from || !to || from === to) continue;
    const key = `${from}\0${to}`;
    const current = counts.get(key);
    if (current) current.count += 1;
    else counts.set(key, { from, to, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

function node(
  id: string,
  label: string,
  kind: string,
  files: string[],
  detail: string,
  weight = Math.max(files.length, 1),
): AtlasPerspectiveNode {
  return { id, label, kind, files: [...files], weight, detail };
}

function perspective(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  nodes: AtlasPerspectiveNode[],
  edges: AtlasPerspectiveEdge[],
): AtlasPerspective {
  return { id, label, summary, nodes, edges };
}

function take(
  files: readonly AtlasFile[],
  buckets: Array<{ id: string; label: string; kind: string; match: (file: AtlasFile) => boolean }>,
): { nodes: AtlasPerspectiveNode[]; groupOf: Map<string, string> } {
  const nodes: AtlasPerspectiveNode[] = [];
  const groupOf = new Map<string, string>();
  for (const bucket of buckets) {
    const matched = files.filter((file) => bucket.match(file) && !groupOf.has(file.path));
    if (matched.length === 0) continue;
    for (const file of matched) groupOf.set(file.path, bucket.id);
    nodes.push(
      node(
        bucket.id,
        bucket.label,
        bucket.kind,
        matched.map((file) => file.path),
        `${matched.length} file${matched.length === 1 ? '' : 's'}`,
        matched.reduce((sum, file) => sum + Math.max(file.lines, 1), 0),
      ),
    );
  }
  return { nodes, groupOf };
}

function named(file: AtlasFile, pattern: RegExp): boolean {
  return pattern.test(file.path) || pattern.test(file.name);
}

function exportsNamed(file: AtlasFile, pattern: RegExp): boolean {
  return file.exportsList.some((name) => pattern.test(name));
}

function fallback(
  id: AtlasPerspective['id'],
  label: string,
  summary: string,
  files: readonly AtlasFile[],
  detail: string,
): AtlasPerspective {
  return perspective(
    id,
    label,
    summary,
    [
      node(
        'none',
        'Nothing stood out',
        'other',
        files.slice(0, 8).map((file) => file.path),
        detail,
        1,
      ),
    ],
    [],
  );
}

function isGenerated(file: AtlasFile): boolean {
  return (
    named(file, /(^|\/)(generated|gen|__generated__|autogen)\//i) ||
    named(file, /\.(generated|g|pb|pb2)\./i) ||
    named(file, /(_pb2|_grpc|\.g\.dart|\.designer\.)/i) ||
    named(file, /(openapi|swagger).*(client|sdk)|graphql.*generated/i)
  );
}

const STYLE_LANG = new Set(['CSS']);
const CODE_SKIP = new Set(['doc', 'asset', 'test', 'config', 'ci', 'other']);

function codeLanguage(file: AtlasFile): string | null {
  const language = languageOf(file);
  if (!language || STYLE_LANG.has(language)) return null;
  return language;
}

/** Where one language, runtime, or process hands work to another. */
export function handoffsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const languages = new Map<string, string[]>();
  for (const file of files) {
    const language = codeLanguage(file);
    if (!language) continue;
    const list = languages.get(language) ?? [];
    list.push(file.path);
    languages.set(language, list);
  }
  const bridges = files.filter((file) => {
    const language = codeLanguage(file);
    if (!language) return false;
    return file.imports.some((path) => {
      const other = byPath.get(path);
      const otherLanguage = other ? codeLanguage(other) : null;
      return Boolean(otherLanguage && otherLanguage !== language);
    });
  });
  const nodes: AtlasPerspectiveNode[] = [...languages.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 8)
    .map(([language, paths]) =>
      node(language, language, 'service', paths, `${paths.length} ${language} files`, paths.length),
    );
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  if (bridges.length > 0) {
    const shown = bridges.slice(0, 24);
    nodes.push(
      node(
        'bridges',
        'Handoff files',
        'api',
        shown.map((file) => file.path),
        `${bridges.length} file${bridges.length === 1 ? '' : 's'} import another language`,
        bridges.length,
      ),
    );
    for (const file of shown) groupOf.set(file.path, 'bridges');
  }
  const sql = files.filter(
    (file) => file.ext === '.sql' || named(file, /(^|\/)(queries|migrations)\//i),
  );
  if (sql.length > 0 && !languages.has('SQL')) {
    nodes.push(
      node(
        'sql',
        'SQL and queries',
        'data',
        sql.map((file) => file.path),
        `${sql.length} query or migration file${sql.length === 1 ? '' : 's'}`,
        sql.length,
      ),
    );
  }
  const native = files.filter((file) =>
    named(file, /\.(so|dll|dylib|node|wasm)$|(^|\/)(ffi|jni|native|bindings)\//i),
  );
  if (native.length > 0) {
    nodes.push(
      node(
        'native',
        'Native boundary',
        'infra',
        native.map((file) => file.path),
        `${native.length} native or Wasm file${native.length === 1 ? '' : 's'}`,
        native.length,
      ),
    );
  }
  if (nodes.length === 0) {
    return fallback(
      'handoffs',
      'Handoffs',
      'Where one language, runtime, or process hands work to another.',
      files,
      'Atlas saw one language and no cross-language imports.',
    );
  }
  return perspective(
    'handoffs',
    'Handoffs',
    languages.size > 1
      ? `This project speaks ${languages.size} languages. The handoff files are where one side calls the other.`
      : 'Where this project hands work to another language, query, or runtime.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Handwritten source versus generated, vendored, or machine-written files. */
export function generatedPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'generated',
      label: 'Generated',
      kind: 'tooling',
      match: isGenerated,
    },
    {
      id: 'spec',
      label: 'Specs that generate code',
      kind: 'data',
      match: (file) =>
        named(file, /(openapi|swagger)\.(json|ya?ml)$|\.proto$|\.graphql$|schema\.prisma$/i),
    },
    {
      id: 'handwritten',
      label: 'Handwritten source',
      kind: 'service',
      match: (file) =>
        !isGenerated(file) &&
        !['doc', 'asset', 'config', 'ci', 'test'].includes(file.role) &&
        file.role !== 'other',
    },
    {
      id: 'checks',
      label: 'Tests and docs',
      kind: 'other',
      match: (file) => file.role === 'test' || file.role === 'doc',
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'generated',
      'Generated',
      'What a person should edit, and what a generator should rewrite.',
      files,
      'Atlas did not separate generated files from handwritten source.',
    );
  }
  return perspective(
    'generated',
    'Generated',
    'Edit the handwritten source. Treat generated files as output unless the generator itself is the work.',
    nodes.map((item) => ({
      ...item,
      detail:
        item.id === 'generated'
          ? `${item.files.length} generated file${item.files.length === 1 ? '' : 's'}. Prefer regenerating over editing.`
          : `${item.files.length} file${item.files.length === 1 ? '' : 's'}`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function lifecycleMatch(
  file: AtlasFile,
  kind: 'create' | 'read' | 'update' | 'delete' | 'archive',
): boolean {
  if (CODE_SKIP.has(file.role) && file.role !== 'other') return false;
  const create = /(^|\/|[._-])(create|insert|register|signup|spawn|store)([._/-]|$)/i;
  const read = /(^|\/|[._-])(list|find|fetch|query|read|show|select|get)([._/-]|$)/i;
  const update = /(^|\/|[._-])(update|edit|patch|save|write)([._/-]|$)/i;
  const remove = /(^|\/|[._-])(delete|remove|destroy|drop|purge|despawn)([._/-]|$)/i;
  const archive = /(archive|soft[-_]?delete|retain|expire|ttl)/i;
  if (kind === 'create')
    return named(file, create) || exportsNamed(file, /^(create|insert|add|register)/i);
  if (kind === 'read') {
    return (
      named(file, read) ||
      exportsNamed(file, /^(get|list|find|fetch|query|read|show)/i) ||
      (file.role === 'route' && !named(file, /(create|edit|new|delete|update)/i))
    );
  }
  if (kind === 'update')
    return named(file, update) || exportsNamed(file, /^(update|edit|patch|save)/i);
  if (kind === 'delete')
    return named(file, remove) || exportsNamed(file, /^(delete|remove|destroy)/i);
  return named(file, archive);
}

/** Create, read, update, delete, and archive paths. */
export function lifecyclePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'create',
      label: profile.kind === 'game' ? 'Spawn' : 'Create',
      kind: 'ui',
      match: (file) => lifecycleMatch(file, 'create'),
    },
    {
      id: 'read',
      label: 'Read',
      kind: 'api',
      match: (file) => lifecycleMatch(file, 'read'),
    },
    {
      id: 'update',
      label: 'Update',
      kind: 'service',
      match: (file) => lifecycleMatch(file, 'update'),
    },
    {
      id: 'delete',
      label: profile.kind === 'game' ? 'Despawn' : 'Delete',
      kind: 'risk',
      match: (file) => lifecycleMatch(file, 'delete'),
    },
    {
      id: 'archive',
      label: 'Archive',
      kind: 'data',
      match: (file) => lifecycleMatch(file, 'archive'),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'lifecycle',
      'Lifecycle',
      'How records, scenes, or resources are created, read, changed, and removed.',
      files,
      'Atlas did not find create, read, update, or delete names. Open Journey for the live path.',
    );
  }
  return perspective(
    'lifecycle',
    'Lifecycle',
    'Create, read, update, delete, and archive. A change is safer when you know which of these it touches.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Who is allowed to act, and the files that decide it. */
export function permissionsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'identity',
      label: 'Identity',
      kind: 'ui',
      match: (file) => named(file, /(auth|login|session|oauth|oidc|sso|jwt|passport)/i),
    },
    {
      id: 'roles',
      label: 'Roles and policies',
      kind: 'risk',
      match: (file) => named(file, /(rbac|role|permission|policy|acl|capability|scope)/i),
    },
    {
      id: 'guards',
      label: 'Guards',
      kind: 'security',
      match: (file) =>
        named(file, /(guard|middleware|authorize|canAccess|requireAuth)/i) ||
        file.imports.some((path) => /(auth|guard|session)/i.test(path)),
    },
    {
      id: 'admin',
      label: 'Admin',
      kind: 'infra',
      match: (file) => named(file, /(admin|staff|operator|superuser)/i),
    },
    {
      id: 'public',
      label: 'Public surface',
      kind: 'api',
      match: (file) =>
        (file.role === 'route' || file.role === 'api') &&
        !named(file, /(auth|login|admin|guard|session)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'permissions',
      'Permissions',
      'Who may act, and the files that decide it.',
      files,
      'Atlas did not find identity, role, or guard files. Ask who is allowed to change this project.',
    );
  }
  return perspective(
    'permissions',
    'Permissions',
    'Identity, roles, guards, and the public surface. Trust asks what is dangerous; this asks who may do it.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Where data enters, how it changes, and where it lands. */
export function lineagePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'sources',
      label: 'Sources',
      kind: 'ui',
      match: (file) =>
        named(file, /(source|ingest|extract|upload|collector|scrape)/i) ||
        file.ext === '.csv' ||
        file.ext === '.parquet' ||
        file.ext === '.geojson' ||
        (file.role === 'data' && !named(file, /(model|schema|warehouse|store)/i)),
    },
    {
      id: 'transforms',
      label: 'Transforms',
      kind: 'service',
      match: (file) =>
        named(file, /(transform|clean|normalize|feature|etl|dbt|pipeline)/i) ||
        file.ext === '.ipynb' ||
        file.ext === '.sql',
    },
    {
      id: 'stores',
      label: 'Stores',
      kind: 'data',
      match: (file) =>
        file.role === 'schema' ||
        named(file, /(model|schema|migration|repository|store|warehouse)/i),
    },
    {
      id: 'sinks',
      label: 'Sinks',
      kind: 'api',
      match: (file) => named(file, /(export|sink|publish|emit|report|dashboard|download)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'lineage',
      'Lineage',
      'Where data enters, how it changes, and where it lands.',
      files,
      'Atlas did not find a data path. Open Data or State if the project keeps records another way.',
    );
  }
  return perspective(
    'lineage',
    'Lineage',
    'Sources, transforms, stores, and sinks. Follow this before changing a field or a table.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** How a change can be undone. */
export function recoveryPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'migrations',
      label: 'Migrations',
      kind: 'data',
      match: (file) =>
        named(file, /(migrat|schema_change|alembic|flyway|liquibase)/i) ||
        /(^|\/)(migrations|migrate|db\/migrate)\//i.test(file.path),
    },
    {
      id: 'backup',
      label: 'Backup and restore',
      kind: 'infra',
      match: (file) => named(file, /(backup|restore|snapshot|dump)/i),
    },
    {
      id: 'rollback',
      label: 'Rollback',
      kind: 'risk',
      match: (file) => named(file, /(rollback|revert|undo|down\.sql|downgrade)/i),
    },
    {
      id: 'health',
      label: 'Health and replay',
      kind: 'service',
      match: (file) => named(file, /(health|ready|replay|dead[-_]?letter|retry)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'recovery',
      'Recovery',
      'How a bad change is undone, restored, or replayed.',
      files,
      'No migration, backup, or rollback files stood out. Ask how this project recovers.',
    );
  }
  return perspective(
    'recovery',
    'Recovery',
    'Migrations, backups, rollbacks, and replay. A plan is incomplete without a way back.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** The live path versus setup, admin, and background work. */
export function hotpathPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const live = files.filter(
    (file) =>
      file.role === 'route' ||
      file.role === 'api' ||
      named(file, /(handler|controller|loop|tick|frame|socket|consumer)/i) ||
      (profile.kind === 'cli' && /(^|\/)(cmd|bin|cli)\//.test(file.path)),
  );
  const liveSet = new Set(live.map((file) => file.path));
  const nearby = files.filter(
    (file) => !liveSet.has(file.path) && file.dependents.some((path) => liveSet.has(path)),
  );
  const { nodes, groupOf } = take(files, [
    {
      id: 'live',
      label:
        profile.kind === 'game' || profile.kind === 'graphics'
          ? 'Frame path'
          : profile.kind === 'cli'
            ? 'Command path'
            : 'Live path',
      kind: 'api',
      match: (file) => liveSet.has(file.path),
    },
    {
      id: 'near',
      label: 'Called by the live path',
      kind: 'service',
      match: (file) => nearby.some((item) => item.path === file.path),
    },
    {
      id: 'cold',
      label: 'Setup and config',
      kind: 'tooling',
      match: (file) => file.role === 'config' || named(file, /(boot|setup|init|config|env)/i),
    },
    {
      id: 'admin',
      label: 'Admin and ops',
      kind: 'infra',
      match: (file) => named(file, /(admin|ops|script|migrat|seed|fixture)/i),
    },
    {
      id: 'background',
      label: 'Background',
      kind: 'data',
      match: (file) => named(file, /(job|worker|cron|queue|consumer|schedule)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'hotpath',
      'Hot path',
      'The live request, frame, or command versus setup and background work.',
      files,
      'Atlas did not find a live path. Open Surface or Runtime.',
    );
  }
  return perspective(
    'hotpath',
    'Hot path',
    'What runs on the live path, what that path calls, and what only runs at setup or in the background.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Where secrets enter, and which files read them. */
export function secretsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const secretFiles = files.filter((file) =>
    named(file, /(^|\/)(\.env|secrets?|credentials?|vault|keystore)|(\.pem|\.p12|\.key)$/i),
  );
  const secretSet = new Set(secretFiles.map((file) => file.path));
  const readers = files.filter(
    (file) =>
      !secretSet.has(file.path) &&
      (named(file, /(secret|credential|token|password|apikey|api[-_]?key|vault)/i) ||
        file.externalImports.some((name) => /dotenv|vault|secretsmanager|keytar/i.test(name)) ||
        file.imports.some((path) => secretSet.has(path))),
  );
  const { nodes, groupOf } = take(files, [
    {
      id: 'stores',
      label: 'Secret stores',
      kind: 'risk',
      match: (file) => secretSet.has(file.path),
    },
    {
      id: 'readers',
      label: 'Readers',
      kind: 'security',
      match: (file) => readers.some((item) => item.path === file.path),
    },
    {
      id: 'config',
      label: 'Config that names secrets',
      kind: 'tooling',
      match: (file) => file.role === 'config' && named(file, /(env|secret|credential|token|auth)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'secrets',
      'Secrets',
      'Where credentials enter the project, and which files read them.',
      files,
      'Atlas did not find secret stores. Ask where credentials live before a change.',
    );
  }
  return perspective(
    'secrets',
    'Secrets',
    'Secret stores, the files that read them, and the config that names them. A leak usually starts here.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Who owns which part of the tree. */
export function ownershipPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const owners = files.filter((file) =>
    named(file, /(^|\/)(CODEOWNERS|OWNERS|MAINTAINERS|CODEOWNERS\.md)$/i),
  );
  const groups = new Map<string, string[]>();
  for (const file of files) {
    if (owners.some((item) => item.path === file.path)) continue;
    const parts = file.path.split('/');
    const root =
      parts[0] === 'packages' ||
      parts[0] === 'apps' ||
      parts[0] === 'services' ||
      parts[0] === 'crates'
        ? parts.slice(0, 2).join('/')
        : (parts[0] ?? '.');
    const list = groups.get(root) ?? [];
    list.push(file.path);
    groups.set(root, list);
  }
  const nodes: AtlasPerspectiveNode[] = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 12)
    .map(([id, paths]) =>
      node(id, id === '.' ? 'Root' : id, 'service', paths, `${paths.length} files`, paths.length),
    );
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  if (owners.length > 0) {
    nodes.unshift(
      node(
        'owners',
        'Owners',
        'risk',
        owners.map((file) => file.path),
        `${owners.length} ownership file${owners.length === 1 ? '' : 's'}`,
        owners.length,
      ),
    );
    for (const file of owners) groupOf.set(file.path, 'owners');
  }
  if (nodes.length === 0) {
    return fallback(
      'ownership',
      'Ownership',
      'Packages, apps, and the files that say who owns them.',
      files,
      'Atlas could not split this tree into owned parts.',
    );
  }
  return perspective(
    'ownership',
    'Ownership',
    'The parts of the tree a team or package owns, and the files that name those owners.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Lockfiles, vendored code, and the packages the project leans on. */
export function supplyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'locks',
      label: 'Lockfiles',
      kind: 'tooling',
      match: (file) =>
        named(
          file,
          /(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum|composer\.lock|Gemfile\.lock|flake\.lock|pubspec\.lock)$/i,
        ),
    },
    {
      id: 'vendored',
      label: 'Vendored or third party',
      kind: 'infra',
      match: (file) => named(file, /(^|\/)(vendor|third_party|third-party|extern|deps)\//i),
    },
    {
      id: 'clients',
      label: 'Generated clients',
      kind: 'api',
      match: (file) => isGenerated(file) || named(file, /(openapi|swagger).*(client|sdk)/i),
    },
    {
      id: 'callers',
      label: 'Files that call outside packages',
      kind: 'service',
      match: (file) => file.externalImports.length >= 2 && !CODE_SKIP.has(file.role),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'supply',
      'Supply',
      'Lockfiles, vendored code, and the files that call outside packages.',
      files,
      'Atlas did not find lockfiles or outside package calls.',
    );
  }
  return perspective(
    'supply',
    'Supply',
    'What this project pins, vendors, or generates from the outside. A dependency change starts here.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

/** Examples, stories, fixtures, and demos that teach the project. */
export function examplesPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const { nodes, groupOf } = take(files, [
    {
      id: 'examples',
      label: 'Examples',
      kind: 'ui',
      match: (file) => named(file, /(^|\/)(examples?|samples?|demos?|playground)\//i),
    },
    {
      id: 'stories',
      label: 'Stories',
      kind: 'service',
      match: (file) => /\.stories\.[cm]?[jt]sx?$|\.story\.[cm]?[jt]sx?$/.test(file.path),
    },
    {
      id: 'fixtures',
      label: 'Fixtures',
      kind: 'data',
      match: (file) => named(file, /(^|\/)(fixtures?|__fixtures__|testdata|golden)\//i),
    },
    {
      id: 'guides',
      label: 'Guides',
      kind: 'other',
      match: (file) =>
        file.role === 'doc' && named(file, /(tutorial|guide|howto|getting[-_]?started|cookbook)/i),
    },
  ]);
  if (nodes.length === 0) {
    return fallback(
      'examples',
      'Examples',
      'Examples, stories, fixtures, and guides that show how to use the project.',
      files,
      'Atlas did not find examples or stories. A newcomer has only the source to learn from.',
    );
  }
  return perspective(
    'examples',
    'Examples',
    'Examples, stories, fixtures, and guides. These are the fastest way to learn how the project is meant to be used.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}
