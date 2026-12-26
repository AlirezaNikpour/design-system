import { dirname } from './paths.ts';
import { ROLE_META } from './roles.ts';
import { firstHeading, firstParagraph, listNames, pluralize, truncate } from './text.ts';
import type {
  AtlasDeployment,
  AtlasFile,
  AtlasFolder,
  AtlasMetrics,
  AtlasProjectProfile,
  AtlasRole,
  AtlasStackItem,
  AtlasStory,
} from './types.ts';

interface StoryInput {
  projectName: string;
  description: string | null;
  files: readonly AtlasFile[];
  folders: readonly AtlasFolder[];
  stack: readonly AtlasStackItem[];
  metrics: AtlasMetrics;
  contents: Map<string, string | null>;
  deployment?: AtlasDeployment;
}

function topDirFor(files: readonly AtlasFile[], roles: AtlasRole[]): string | null {
  const counts = new Map<string, number>();
  for (const file of files) {
    if (!roles.includes(file.role)) continue;
    const dir = dirname(file.path);
    counts.set(dir, (counts.get(dir) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [dir, count] of counts) {
    // Prefer shallower folders on ties so the guide points at the umbrella directory
    if (count > bestCount || (count === bestCount && best !== null && dir.length < best.length)) {
      best = dir;
      bestCount = count;
    }
  }
  return best;
}

function commonRoot(paths: readonly string[]): string | null {
  if (paths.length === 0) return null;
  const split = paths.map((p) => dirname(p).split('/'));
  const first = split[0] as string[];
  let depth = 0;
  while (depth < first.length && split.every((parts) => parts[depth] === first[depth])) depth += 1;
  const root = first.slice(0, depth).join('/');
  return root === '' || root === '.' ? null : root;
}

function roleRoot(files: readonly AtlasFile[], roles: AtlasRole[]): string | null {
  const matched = files.filter((f) => roles.includes(f.role)).map((f) => f.path);
  return commonRoot(matched) ?? topDirFor(files, roles);
}

function shallowest(files: readonly AtlasFile[], pattern: RegExp): string | undefined {
  return files
    .filter((f) => f.role !== 'test' && pattern.test(f.path))
    .sort(
      (a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path),
    )[0]?.path;
}

export function buildStory(input: StoryInput): AtlasStory {
  const { files, stack, metrics, contents } = input;
  const byPath = new Map(files.map((f) => [f.path, f]));
  const readme = files.find((f) => /^readme\.mdx?$/i.test(f.path));
  const readmeContent = readme ? (contents.get(readme.path) ?? null) : null;

  const count = (roles: AtlasRole[]) => files.filter((f) => roles.includes(f.role)).length;
  const routes = count(['route']);
  const apis = count(['api']);
  const components = count(['section', 'block', 'ui', 'component', 'template', 'layout']);
  const contentEntries = count(['content']);
  const frameworks = stack.filter((item) => item.category === 'framework');
  const framework = frameworks.length === 1 ? frameworks[0] : undefined;
  const language = stack.find((s) => s.category === 'language');
  const uiLibs = stack.filter((s) => s.category === 'ui').map((s) => s.name);
  const mobile = ['flutter', 'react-native', 'expo'].includes(framework?.id ?? '');
  const service = [
    'laravel',
    'symfony',
    'django',
    'drf',
    'rails',
    'spring',
    'fastapi',
    'flask',
    'nestjs',
    'aspnet',
    'gin',
    'echo',
    'fiber',
    'axum',
    'actix',
    'phoenix',
    'wordpress',
  ].includes(framework?.id ?? '');

  const headline = (readmeContent && firstHeading(readmeContent)) || input.projectName;
  const templates = count(['template']);
  const shape = [
    routes > 0 ? pluralize(routes, mobile ? 'screen' : 'page') : '',
    service && apis > 0 ? pluralize(apis, 'endpoint') : '',
    service && templates > 0 ? pluralize(templates, 'template') : '',
    !service && components > 0 ? pluralize(components, mobile ? 'widget' : 'component') : '',
    !service && contentEntries > 0
      ? pluralize(contentEntries, 'content entry', 'content entries')
      : '',
    (service || frameworks.length > 1) && count(['schema']) > 0
      ? pluralize(count(['schema']), 'model')
      : '',
  ].filter(Boolean);
  const kind = framework
    ? `${framework.name} project`
    : frameworks.length > 1
      ? `Project using ${listNames(frameworks.map((item) => item.name))}`
      : language
        ? `${language.name} project`
        : 'Project';
  const generated = shape.length > 0 ? `${kind} with ${listNames(shape)}.` : `${kind}.`;
  const summary = truncate(
    (readmeContent && firstParagraph(readmeContent)) || input.description || generated,
    320,
  );

  const facts: string[] = [];
  facts.push(`${pluralize(files.length, 'file')} scanned. ${generated}`);
  if (stack.length > 0) {
    facts.push(
      `Built with ${listNames(
        stack.filter((s) => s.category !== 'tooling').map((s) => s.name),
        6,
      )}.`,
    );
  }
  if (uiLibs.length > 0 && framework?.id === 'astro') {
    facts.push(
      `Interactive parts use ${listNames(uiLibs)} islands; everything else ships as static HTML.`,
    );
  }
  if (apis > 0) {
    facts.push(
      `${pluralize(apis, 'server endpoint')} ${apis === 1 ? 'handles' : 'handle'} requests such as forms.`,
    );
  }
  const hottest = metrics.hotspots[0];
  if (hottest) {
    facts.push(
      `Most-shared file: ${hottest.path} (used by ${pluralize(hottest.dependents, 'file')}).`,
    );
  }
  if (metrics.cycles.length > 0) {
    facts.push(
      `${pluralize(metrics.cycles.length, 'circular import loop')} found. Worth untangling.`,
    );
  }
  if (input.deployment && input.deployment.targets.length > 0) facts.push(input.deployment.plan);

  const startHere: AtlasStory['startHere'] = [];
  const add = (path: string | undefined | null, reason: string) => {
    if (!path || !byPath.has(path) || startHere.some((s) => s.path === path)) return;
    startHere.push({ path, reason });
  };
  add(readme?.path, 'Project overview, setup steps, and conventions.');
  add(
    shallowest(files, /(^|\/)docs\/architecture\.mdx?$/i),
    'Explains how the layers fit together.',
  );
  add('package.json', 'Dependencies and the commands you can run.');
  add(
    shallowest(files, /(^|\/)(astro|next|vite|nuxt|svelte)\.config\.[cm]?[jt]s$/),
    'Framework configuration and integrations.',
  );
  add(
    shallowest(files, /(^|\/)content\.config\.[cm]?[jt]s$/),
    'Registers every content collection and its schema.',
  );
  add(
    metrics.hotspots.map((h) => byPath.get(h.path)).find((f) => f?.role === 'lib')?.path,
    'The most-used logic module: many files depend on it.',
  );
  add(
    files
      .filter((f) => f.role === 'layout')
      .sort((a, b) => b.dependents.length - a.dependents.length)[0]?.path,
    'The shared page frame (head, header, footer).',
  );
  add(
    files.find((f) => f.role === 'route' && f.route === '/')?.path,
    'The home page: follow its imports to see the whole stack.',
  );
  add('composer.json', 'PHP packages and the Composer scripts you can run.');
  add('pubspec.yaml', 'Dart packages and the Flutter app name.');
  add('go.mod', 'Go module path and dependencies.');
  add('Cargo.toml', 'Rust package and crate dependencies.');
  add('Gemfile', 'Ruby gems for this app.');
  add('pyproject.toml', 'Python project settings and dependencies.');
  add('manage.py', 'Django command line. Start here to see how the app boots.');
  add(
    shallowest(files, /(^|\/)Dockerfile[^/]*$/),
    'Container build: the base image and the command the host runs.',
  );

  const editGuide: AtlasStory['editGuide'] = [];
  const guide = (task: string, path: string | null, detail: string) => {
    if (path) editGuide.push({ task, path, detail });
  };
  guide(
    'Change text, images, or data on a page',
    roleRoot(files, ['content']),
    'Edit the content entry; pages update automatically on the next build.',
  );
  guide(
    mobile ? 'Add or rename a screen' : 'Add or rename a page',
    roleRoot(files, ['route']),
    mobile
      ? 'Screens are the places a person can navigate to.'
      : service
        ? 'Route files decide which URL runs which code.'
        : 'Each file here becomes a URL. Dynamic [param] files generate many pages.',
  );
  guide(
    'Change which fields content allows',
    roleRoot(files, ['schema']),
    'Update the schema, then fix any content the build flags as invalid.',
  );
  guide(
    'Change how data is loaded or combined',
    roleRoot(files, ['lib']),
    'Logic modules shape content for pages; check their dependents before changing behavior.',
  );
  guide(
    'Rearrange sections on a page type',
    roleRoot(files, ['template']),
    'Templates set the order of sections.',
  );
  guide(
    'Edit a page section',
    roleRoot(files, ['section']),
    'Sections are self-contained page parts; reuse primitives inside them.',
  );
  guide(
    'Tweak a reusable building block',
    roleRoot(files, ['ui', 'block', 'component']),
    'Changes here ripple to every place the component is used.',
  );
  guide(
    'Change site-wide head, header, or footer',
    topDirFor(files, ['layout']),
    'Layouts wrap every page.',
  );
  guide(
    'Adjust colors, spacing, or fonts',
    roleRoot(files, ['tokens']) ?? topDirFor(files, ['style']),
    'Prefer changing tokens over hard-coded values.',
  );
  guide(
    'Change a form or server endpoint',
    roleRoot(files, ['api']),
    'Endpoints run on the server; keep secrets in environment variables.',
  );
  const testRunner = files.some((f) => f.path === 'pubspec.yaml')
    ? 'Run flutter test after changes.'
    : files.some((f) => f.path === 'composer.json')
      ? 'Run composer test after changes.'
      : files.some((f) => f.path === 'go.mod')
        ? 'Run go test ./... after changes.'
        : 'Run the project test command after changes.';
  guide('Add or update tests', roleRoot(files, ['test']), testRunner);
  guide(
    'Change how this is hosted',
    input.deployment?.targets[0]?.files[0] ?? null,
    'These files tell the host how to build and run the project. Atlas reads them; it does not deploy.',
  );

  return {
    headline,
    summary,
    facts,
    startHere: startHere.slice(0, 10),
    editGuide: editGuide.map((g) => ({ ...g, detail: g.detail || ROLE_META.other.description })),
  };
}

const PROFILE_FACT = /^Atlas reads this as /;

/** Adds the project reading to a story without replacing a README summary. */
export function tuneStoryForProfile(
  story: AtlasStory,
  profile: AtlasProjectProfile,
  files: readonly AtlasFile[],
): AtlasStory {
  const facts = story.facts.filter((fact) => !PROFILE_FACT.test(fact));
  facts.push(`Atlas reads this as ${profile.summary}`);
  const hasRoutes = files.some((file) => file.role === 'route');
  const editGuide = hasRoutes
    ? story.editGuide
    : story.editGuide.filter(
        (item) => !/page|screen|section|layout|site-wide|building block/i.test(item.task),
      );
  const startHere = [...story.startHere];
  const add = (path: string | undefined, reason: string) => {
    if (!path || !files.some((file) => file.path === path)) return;
    if (startHere.some((item) => item.path === path)) return;
    startHere.push({ path, reason });
  };
  if (profile.kind === 'library') {
    add(
      files.find(
        (file) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) || file.path === 'src/lib.rs',
      )?.path,
      'The public entry other packages import.',
    );
  }
  if (profile.kind === 'cli' || profile.entries?.includes('cli')) {
    add(
      files.find(
        (file) => /(^|\/)(cmd|bin|cli)\//.test(file.path) || /^(main|cli)\./.test(file.name),
      )?.path,
      'A command entry. Follow it to see what the tool actually runs.',
    );
  }
  if (profile.kind === 'data') {
    add(
      files.find((file) => file.ext === '.ipynb' || file.path === 'dbt_project.yml')?.path,
      'A notebook or pipeline file: the usual place to see how data moves.',
    );
  }
  if (profile.kind === 'infra') {
    add(
      files.find((file) => file.ext === '.tf' || file.role === 'ci')?.path,
      'An infrastructure or pipeline file that decides what gets applied.',
    );
  }
  if (profile.kind === 'game') {
    add(
      files.find((file) => file.path.endsWith('project.godot') || file.ext === '.gd')?.path,
      'The game project or a gameplay script.',
    );
  }
  if (profile.kind === 'agent') {
    add(
      files.find((file) => /(agent|prompt|chat)/i.test(file.path))?.path,
      'An agent or prompt file: the usual place to see how a turn starts.',
    );
  }
  if (profile.kind === 'realtime') {
    add(
      files.find((file) => /(socket|channel|realtime)/i.test(file.path))?.path,
      'A socket or channel file that keeps clients in sync.',
    );
  }
  if (profile.kind === 'operator') {
    add(
      files.find((file) => /reconcil/i.test(file.path))?.path,
      'A reconciler: the loop that brings cluster state in line.',
    );
  }
  return {
    ...story,
    facts,
    startHere: startHere.slice(0, 10),
    editGuide,
  };
}
