import { parseJsonc } from './text.ts';
import type { AtlasDeployment, AtlasDeploymentTarget } from './types.ts';

const WORKFLOW_RE = /^\.github\/workflows\/.+\.ya?ml$/i;
const K8S_RE = /(^|\/)(k8s|kubernetes|deploy|helm|charts)\/.+\.ya?ml$/i;
const TERRAFORM_RE = /\.tf$/i;

function read(files: ReadonlyMap<string, string | null>, path: string): string {
  return files.get(path) ?? '';
}

function dockerFiles(paths: readonly string[]): string[] {
  return paths.filter((path) =>
    /(^|\/)(Dockerfile[^/]*|docker-compose[^/]*|compose\.ya?ml)$/i.test(path),
  );
}

function composeServices(text: string): string[] {
  const block = text.split(/^services:\s*$/m)[1];
  if (!block) return [];
  const names: string[] = [];
  for (const match of block.matchAll(/^\s{2}([A-Za-z0-9_-]+):\s*$/gm)) {
    if (match[1]) names.push(match[1]);
  }
  return names;
}

function dockerSummary(
  paths: readonly string[],
  files: ReadonlyMap<string, string | null>,
): string {
  const dockerfile = paths.find((path) => /(^|\/)Dockerfile/i.test(path));
  const text = dockerfile ? read(files, dockerfile) : '';
  const from = text.match(/^FROM\s+(\S+)/im)?.[1];
  const expose = text.match(/^EXPOSE\s+(\d+)/im)?.[1];
  const compose = paths.find((path) => /compose[^/]*\.ya?ml$/i.test(path));
  const services = compose ? composeServices(read(files, compose)) : [];
  const bits = [
    from ? `base image ${from}` : '',
    expose ? `port ${expose}` : '',
    services.length > 0 ? `services ${services.join(', ')}` : '',
  ].filter(Boolean);
  return bits.length > 0
    ? `Container build (${bits.join('; ')}).`
    : 'Container build for this project.';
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

function workflowSummary(
  paths: readonly string[],
  files: ReadonlyMap<string, string | null>,
): string {
  const deploys = paths.filter((path) =>
    /deploy|flyctl|vercel|kubectl|terraform|serverless|firebase/i.test(
      `${path}\n${read(files, path)}`,
    ),
  );
  if (deploys.length > 0) {
    return `GitHub Actions runs checks and a deploy from ${deploys.length === 1 ? deploys[0] : `${deploys.length} workflows`}.`;
  }
  return 'GitHub Actions runs checks when code changes.';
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
  return `This project ships with ${listNames(targets.map((target) => target.name))}. The files on each card are what a build or host reads.`;
}

/** Reads hosting, container, pipeline, and infrastructure files into a deploy plan. */
export function detectDeployment(files: ReadonlyMap<string, string | null>): AtlasDeployment {
  const paths = [...files.keys()].sort();
  const targets: AtlasDeploymentTarget[] = [];
  const add = (target: AtlasDeploymentTarget) => {
    if (target.files.length === 0) return;
    targets.push(target);
  };

  const containers = dockerFiles(paths);
  add({
    id: 'docker',
    name: 'Docker',
    kind: 'container',
    summary: dockerSummary(containers, files),
    files: containers,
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
    add({
      id: host.id,
      name: host.name,
      kind: 'host',
      summary: host.summary(read(files, matched[0] ?? '')),
      files: matched,
    });
  }

  const workflows = paths.filter((path) => WORKFLOW_RE.test(path));
  add({
    id: 'github-actions',
    name: 'GitHub Actions',
    kind: 'pipeline',
    summary: workflowSummary(workflows, files),
    files: workflows,
  });

  const terraform = paths.filter((path) => TERRAFORM_RE.test(path));
  add({
    id: 'terraform',
    name: 'Terraform',
    kind: 'infrastructure',
    summary: terraformSummary(terraform, files),
    files: terraform,
  });

  const kubernetes = paths.filter((path) => K8S_RE.test(path));
  add({
    id: 'kubernetes',
    name: 'Kubernetes',
    kind: 'infrastructure',
    summary: k8sSummary(kubernetes, files),
    files: kubernetes,
  });

  return { targets, plan: deployPlan(targets) };
}
