import { COMPOSE, configurationSteps, RECIPE, recipeSteps } from './containers.ts';
import { parseJsonc } from './text.ts';
import type { AtlasDeployment, AtlasDeploymentTarget, AtlasFile } from './types.ts';

const WORKFLOW_RE = /^\.github\/workflows\/.+\.ya?ml$/i;
const K8S_RE = /(^|\/)(k8s|kubernetes|deploy|helm|charts)\/.+\.ya?ml$/i;
const TERRAFORM_RE = /\.tf$/i;

function read(files: ReadonlyMap<string, string | null>, path: string): string {
  return files.get(path) ?? '';
}

function vercelSummary(text: string): string {
  const json = parseJsonc(text);
  if (!json || typeof json !== 'object') return 'Vercel hosting configuration.';
  const record = json as Record<string, unknown>;
  const bits: string[] = [];
  if (Array.isArray(record.rewrites) && record.rewrites.length > 0) {
    bits.push(`${record.rewrites.length} rewrite${record.rewrites.length === 1 ? '' : 's'}`);
  }
  if (Array.isArray(record.redirects) && record.redirects.length > 0) {
    bits.push(`${record.redirects.length} redirect${record.redirects.length === 1 ? '' : 's'}`);
  }
  if (record.functions && typeof record.functions === 'object') bits.push('serverless functions');
  if (record.cleanUrls === true) bits.push('clean URLs');
  return bits.length > 0 ? `Vercel hosting (${bits.join(', ')}).` : 'Vercel hosting configuration.';
}

function flySummary(text: string): string {
  const app = text.match(/^app\s*=\s*['"]([^'"]+)['"]/m)?.[1];
  const region = text.match(/^primary_region\s*=\s*['"]([^'"]+)['"]/m)?.[1];
  const bits = [app ? `app ${app}` : '', region ? `region ${region}` : ''].filter(Boolean);
  return bits.length > 0 ? `Fly.io app (${bits.join(', ')}).` : 'Fly.io app configuration.';
}

function terraformSummary(
  paths: readonly string[],
  files: ReadonlyMap<string, string | null>,
): string {
  const providers = new Set<string>();
  for (const path of paths) {
    for (const match of read(files, path).matchAll(/provider\s+"([^"]+)"/g)) {
      if (match[1]) providers.add(match[1]);
    }
  }
  const names = [...providers];
  return names.length > 0
    ? `Terraform defines infrastructure (${names.join(', ')}).`
    : 'Terraform defines infrastructure for this project.';
}

function k8sSummary(paths: readonly string[], files: ReadonlyMap<string, string | null>): string {
  const kinds = new Set<string>();
  for (const path of paths) {
    for (const match of read(files, path).matchAll(/^kind:\s*([A-Za-z]+)/gm)) {
      if (match[1]) kinds.add(match[1]);
    }
  }
  const names = [...kinds];
  return names.length > 0
    ? `Kubernetes resources (${names.join(', ')}).`
    : 'Kubernetes manifests for this project.';
}

function listNames(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function deployPlan(targets: readonly AtlasDeploymentTarget[]): string {
  if (targets.length === 0) return '';
  return `The project has instructions for ${listNames(targets.map((target) => target.name))}. They describe what can run, not what is live.`;
}

/** Reads hosting, container, pipeline, and infrastructure files into a deploy plan. */
export function detectDeployment(
  files: ReadonlyMap<string, string | null>,
  index: ReadonlyMap<string, AtlasFile>,
): AtlasDeployment {
  const paths = [...files.keys()].sort();
  const targets: AtlasDeploymentTarget[] = [];
  const add = (target: AtlasDeploymentTarget) => {
    if (target.files.length === 0) return;
    targets.push(target);
  };

  const composeFiles = new Set(paths.filter((p) => !WORKFLOW_RE.test(p) && COMPOSE.test(p)));
  const recipes = new Set(
    paths.filter((p) => !WORKFLOW_RE.test(p) && RECIPE.test(p) && !composeFiles.has(p)),
  );
  const workflows = paths.filter((path) => WORKFLOW_RE.test(path));
  const gitlab = paths.filter((path) => path === '.gitlab-ci.yml');
  function readPlan(path: string, compose: boolean) {
    const file = index.get(path);
    if (!file) return;
    file.deliveryRole = compose ? 'compose' : 'pipeline';
    file.observations = configurationSteps(path, read(files, path), files, compose);
    file.summary = compose ? 'How services run together' : 'Automated tasks';
    file.explanation = compose
      ? 'Compose describes which parts of the app run together. Each service runs in its own container. A shared network lets them talk to each other.'
      : 'This is a pipeline: a list of jobs that can run automatically. A build prepares a package. Publishing makes it available, but does not mean anyone is running it.';
    if (!file.observations.length)
      file.explanation += ' Atlas could not read specific steps from this file.';
    for (const step of file.observations) {
      if (!step.path || WORKFLOW_RE.test(step.path) || step.path === '.gitlab-ci.yml') continue;
      if (step.reference === 'recipe') recipes.add(step.path);
      if (step.reference === 'compose') composeFiles.add(step.path);
    }
  }
  for (const path of [...workflows, ...gitlab]) readPlan(path, false);
  for (const path of composeFiles) readPlan(path, true);
  const containers = new Set([...recipes, ...composeFiles]);
  for (const path of recipes) {
    const file = index.get(path);
    if (!file) continue;
    file.deliveryRole = 'recipe';
    file.observations = recipeSteps(read(files, path));
    file.summary = 'How the app is packaged';
    file.explanation =
      'Docker follows this recipe to make an image: a package that can run on another machine. The last stage is the default result. The recipe does not create a network for the running app.';
    if (!file.observations.length) file.explanation += ' Atlas could not identify the build steps.';
  }
  const firstStep = recipes.size === 1 ? index.get([...recipes][0]!)?.observations?.[0] : null;
  add({
    id: 'docker',
    name: 'Docker',
    kind: 'container',
    summary: `${recipes.size} build recipe${recipes.size === 1 ? '' : 's'} and ${composeFiles.size} Compose file${composeFiles.size === 1 ? '' : 's'}.${firstStep ? ` ${firstStep.text}` : ''}`,
    files: [...containers],
  });

  const hosted: Array<{
    id: string;
    name: string;
    test: RegExp;
    summary: (text: string) => string;
  }> = [
    { id: 'vercel', name: 'Vercel', test: /(^|\/)vercel\.json$/i, summary: vercelSummary },
    {
      id: 'netlify',
      name: 'Netlify',
      test: /(^|\/)netlify\.toml$/i,
      summary: () => 'Netlify hosting configuration.',
    },
    {
      id: 'cloudflare',
      name: 'Cloudflare',
      test: /(^|\/)wrangler\.(toml|jsonc?)$/i,
      summary: () => 'Cloudflare Workers or Pages configuration.',
    },
    { id: 'fly', name: 'Fly.io', test: /(^|\/)fly\.toml$/i, summary: flySummary },
    {
      id: 'render',
      name: 'Render',
      test: /(^|\/)render\.ya?ml$/i,
      summary: () => 'Render service configuration.',
    },
    {
      id: 'railway',
      name: 'Railway',
      test: /(^|\/)railway\.(toml|json)$/i,
      summary: () => 'Railway service configuration.',
    },
    {
      id: 'heroku',
      name: 'Heroku',
      test: /(^|\/)(Procfile|app\.json)$/i,
      summary: () => 'Process list for a Heroku-style host.',
    },
    {
      id: 'firebase',
      name: 'Firebase',
      test: /(^|\/)firebase\.json$/i,
      summary: () => 'Firebase hosting or functions configuration.',
    },
    {
      id: 'serverless',
      name: 'Serverless Framework',
      test: /(^|\/)serverless\.ya?ml$/i,
      summary: () => 'Serverless Framework functions and resources.',
    },
    {
      id: 'amplify',
      name: 'AWS Amplify',
      test: /(^|\/)amplify\.yml$/i,
      summary: () => 'AWS Amplify build and hosting configuration.',
    },
    {
      id: 'nginx',
      name: 'nginx',
      test: /(^|\/)nginx\.conf$/i,
      summary: () => 'nginx routing and proxy configuration.',
    },
    {
      id: 'caddy',
      name: 'Caddy',
      test: /(^|\/)Caddyfile$/i,
      summary: () => 'Caddy server configuration.',
    },
  ];

  for (const host of hosted) {
    const matched = paths.filter((path) => host.test.test(path));
    if (matched.length === 0) continue;
    for (const path of matched) {
      const file = index.get(path);
      if (!file) continue;
      file.deliveryRole = 'host';
      file.summary = `Hosting with ${host.name}`;
      file.explanation = `These settings tell ${host.name} how to serve this project. ${host.summary(read(files, path))}`;
      if (host.id === 'vercel') {
        const json = parseJsonc(read(files, path));
        const record = json && typeof json === 'object' ? (json as Record<string, unknown>) : null;
        const notes: AtlasFile['observations'] = [];
        if (record && Array.isArray(record.rewrites) && record.rewrites.length)
          notes.push({
            label: 'Page addresses',
            text: `Sends ${record.rewrites.length} address${record.rewrites.length === 1 ? '' : 'es'} to another page inside the site.`,
          });
        if (record && Array.isArray(record.redirects) && record.redirects.length)
          notes.push({
            label: 'Redirects',
            text: `Sends ${record.redirects.length} old address${record.redirects.length === 1 ? '' : 'es'} to a new one.`,
          });
        if (record?.cleanUrls === true)
          notes.push({
            label: 'Clean addresses',
            text: 'Lets people open pages without typing .html at the end.',
          });
        if (notes.length) file.observations = notes;
      }
    }
    add({
      id: host.id,
      name: host.name,
      kind: 'host',
      summary:
        matched.length === 1
          ? host.summary(read(files, matched[0]!))
          : `${matched.length} separate ${host.name} settings files.`,
      files: matched,
    });
  }

  add({
    id: 'github-actions',
    name: 'GitHub Actions',
    kind: 'pipeline',
    summary: 'Jobs that GitHub can run for the team. Open a workflow to see what starts it.',
    files: workflows,
  });
  add({
    id: 'gitlab',
    name: 'GitLab CI',
    kind: 'pipeline',
    summary: 'Jobs that GitLab can run for the team.',
    files: gitlab,
  });

  const terraform = paths.filter((path) => TERRAFORM_RE.test(path));
  add({
    id: 'terraform',
    name: 'Terraform',
    kind: 'infrastructure',
    summary: terraformSummary(terraform, files),
    files: terraform,
  });

  const kubernetes = paths.filter(
    (path) => K8S_RE.test(path) && !containers.has(path) && !WORKFLOW_RE.test(path),
  );
  add({
    id: 'kubernetes',
    name: 'Kubernetes',
    kind: 'infrastructure',
    summary: k8sSummary(kubernetes, files),
    files: kubernetes,
  });

  for (const path of [...terraform, ...kubernetes]) {
    const file = index.get(path);
    if (!file) continue;
    file.deliveryRole = 'infrastructure';
    if (TERRAFORM_RE.test(path)) {
      file.summary = 'Resources for the app';
      file.explanation = `Terraform describes what the team wants to set up, such as machines or storage. ${terraformSummary([path], files)}`;
    } else {
      file.summary = 'Running the app on a group of machines';
      file.explanation = `This looks like a plan for Kubernetes, which manages running containers. ${k8sSummary([path], files)}`;
    }
  }
  return { targets, plan: deployPlan(targets) };
}
