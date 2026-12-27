import { basename } from './paths.ts';
import { displayName, listNames } from './text.ts';
import type { AtlasFile, AtlasManifest, AtlasObservation } from './types.ts';

function humanName(path: string) {
  return displayName(path)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ');
}

function unique(steps: AtlasObservation[]) {
  const seen = new Set<string>();
  return steps.filter((step) => {
    const key = `${step.label}\0${step.text}\0${step.path ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function named(paths: readonly string[], files: Map<string, AtlasFile>, max = 4) {
  return listNames(
    paths.map((path) => files.get(path)?.name ?? basename(path)),
    max,
  );
}

/** A short first sentence for the map. Prefer what the source says to a role inferred from a path. */
export function filePurpose(file: AtlasFile, files?: Map<string, AtlasFile>): string {
  if (file.deliveryRole === 'pipeline') {
    const start = file.observations?.find((item) => item.label === 'When it starts');
    return start ? `${start.text} The jobs below are the work it can do.` : file.explanation;
  }
  if (file.deliveryRole) return file.explanation;
  const name = humanName(file.path);
  const requests = file.observations?.find((item) => item.label === 'Incoming requests');
  if (requests) return requests.text;
  if (file.observations?.some((item) => item.label === 'Outgoing request'))
    return 'This file asks the server for information or to do some work.';
  if (file.role === 'route')
    return file.route
      ? `Visitors open this page at ${file.route}. It brings together what they see there.`
      : `This is the ${name} screen. It brings together what people see here.`;
  if (file.role === 'api')
    return `Other parts of the app can ask this file for information or send it work${file.route ? ` at ${file.route}` : ''}.`;
  if (file.role === 'test')
    return `This is an automated check. It gives the team a way to notice if a change breaks ${name.replace(/\.(test|spec)$/i, '')}.`;
  if (file.role === 'style')
    return `${file.name} sets how things look on screen, such as spacing, colors and text.`;
  if (file.role === 'schema')
    return `${name} describes what a valid record looks like so different parts of the project agree on its shape.`;
  if (file.role === 'data' || file.role === 'content')
    return `${name} holds information that other parts of the project can use.`;
  if (
    ['ui', 'component', 'section', 'block'].includes(file.role) &&
    /\.(tsx|jsx|astro|vue|svelte)$/.test(file.path)
  ) {
    const page =
      files && file.dependents.map((path) => files.get(path)).find((item) => item?.route);
    const pieces = files
      ? file.imports.filter((path) => {
          const role = files.get(path)?.role;
          return role && ['ui', 'component', 'section', 'block', 'layout'].includes(role);
        })
      : [];
    const where = page?.route ? ` People see it on the page at ${page.route}.` : '';
    const built = pieces.length ? ` It is built from ${named(pieces, files!)}.` : '';
    return `${file.name} is part of the screen.${where}${built}`;
  }
  if (['layout', 'template'].includes(file.role))
    return `${name} gives pages a common structure so they can share the same design.`;
  if (file.name === 'package.json')
    return 'Lists the tools the project needs and the shortcuts the team can use to run tasks.';
  const exported = file.exportsList.filter((item) => item !== 'default');
  if (exported.length) return `Other files can use ${listNames(exported, 4)} from here.`;
  if (file.role === 'lib')
    return `${file.name} holds shared logic that other parts of the project can use.`;
  if (file.role === 'script')
    return `${file.name} is a script the team can run to do a project task.`;
  if (file.role === 'config')
    return `${file.name} holds settings that tools read when they build or run the project.`;
  if (file.role === 'doc')
    return 'This is written for people to read. It explains the project without running any code.';
  return file.explanation;
}

function samplePath(path: string) {
  return /(^|\/)(test|tests|__tests__|fixtures)\//.test(path);
}

/** A reading trail, not execution order. Each hop in the first trail follows a real reference. */
export function projectTrails(manifest: AtlasManifest) {
  const files = new Map(manifest.files.map((file) => [file.path, file]));
  const delivery = new Set(manifest.deployment?.targets.flatMap((target) => target.files));
  const checks = manifest.files.filter((f) => f.role === 'test').map((f) => f.path);
  const candidates = manifest.files.filter((f) => !delivery.has(f.path) && f.role !== 'test');
  const entries = new Set(manifest.metrics.entryPoints);
  const priority = (f: AtlasFile) =>
    Number(f.route === '/') * 80 +
    Number(f.role === 'route') * 40 +
    Number(entries.has(f.path)) * 20 +
    Number(f.role === 'api') * 10 +
    Math.min(f.imports.length, 9);
  const roots = candidates.sort((a, b) => priority(b) - priority(a));
  const first = roots[0];
  const tour: string[] = [];
  const request = manifest.edges.find(
    (e) => e.kind === 'http' && files.get(e.from)?.role !== 'test',
  );
  if (request) {
    // Walk back from the client to find the nearest page that uses it.
    const paths = [[request.from]];
    const seen = new Set([request.from, request.to]);
    for (const path of paths) {
      const file = files.get(path[0]!);
      if (!file) continue;
      if (file.role === 'route' || entries.has(file.path)) {
        tour.push(...path);
        break;
      }
      if (path.length >= 4) continue;
      for (const parent of file.dependents) {
        if (seen.has(parent) || files.get(parent)?.role === 'test') continue;
        seen.add(parent);
        paths.push([parent, ...path]);
      }
    }
    if (!tour.length) tour.push(request.from);
    tour.push(request.to);
  } else if (first) {
    tour.push(
      priority(first)
        ? first.path
        : (manifest.story.startHere.find((s) => files.has(s.path) && !delivery.has(s.path))?.path ??
            first.path),
    );
  }
  while (tour.length && tour.length < 7) {
    const last = files.get(tour.at(-1)!);
    const options = last?.imports
      .map((p) => files.get(p))
      .filter(
        (f): f is AtlasFile =>
          !!f && f.role !== 'test' && !delivery.has(f.path) && !tour.includes(f.path),
      );
    const weight = (f: AtlasFile) =>
      ['data', 'schema', 'content', 'api'].includes(f.role)
        ? 3
        : ['style', 'asset', 'config'].includes(f.role)
          ? 0
          : f.imports.length
            ? 2
            : 1;
    const next = options?.sort((a, b) => weight(b) - weight(a))[0];
    if (!next) break;
    tour.push(next.path);
  }
  const deployment = [...delivery].filter((p) => files.has(p) && !samplePath(p));
  const links = (p: string) => files.get(p)?.observations?.some((step) => step.reference);
  deployment.sort(
    (a, b) =>
      Number(links(b)) - Number(links(a)) ||
      Number(files.get(b)?.deliveryRole === 'pipeline') -
        Number(files.get(a)?.deliveryRole === 'pipeline'),
  );
  const connected = checks.filter((path) =>
    files.get(path)?.imports.some((item) => tour.includes(item)),
  );
  const rest = checks.filter((path) => !connected.includes(path));
  return { tour, deployment, checks: [...connected, ...rest].slice(0, 8) };
}

/** Why this stop follows the previous one. Empty when the hop is only a reading order. */
export function hopReason(manifest: AtlasManifest, from: string | undefined, to: string) {
  if (!from) return '';
  const edge = manifest.edges.find((item) => item.from === from && item.to === to);
  if (edge?.kind === 'http') return 'The previous file asks the server for this.';
  if (edge) return 'The previous file uses this one.';
  const reverse = manifest.edges.find((item) => item.from === to && item.to === from);
  if (reverse?.kind === 'http') return 'This file asks the previous one for work.';
  return '';
}

/** All configuration references stay separate from code imports and their metrics. */
export function fileReading(manifest: AtlasManifest, file: AtlasFile) {
  const files = new Map(manifest.files.map((item) => [item.path, item]));
  const facts = unique([...(file.observations ?? [])]);
  const related: AtlasObservation[] = [];
  const purpose = filePurpose(file, files);
  if (file.path === 'package.json') {
    for (const script of manifest.scripts
      .filter((s) => !s.runner || s.runner === 'npm')
      .slice(0, 6)) {
      facts.push({ label: script.name, text: script.explanation });
    }
  }
  const plans = new Set<string>();
  let pipelineFound = false;
  if (file.deliveryRole === 'recipe' || file.deliveryRole === 'compose') {
    for (const other of manifest.files) {
      if (other.deliveryRole !== 'compose') continue;
      for (const step of other.observations ?? []) {
        if (step.path !== file.path) continue;
        plans.add(other.path);
        related.push({ label: step.label, text: step.text, path: other.path });
        if (file.deliveryRole !== 'recipe') continue;
        for (const key of step.networks ?? []) {
          const network = other.observations?.find((item) => item.networkKey === key);
          if (network)
            related.push({
              label: network.label,
              text: `The Dockerfile does not create this network. ${network.text}`,
              path: other.path,
            });
        }
      }
    }
    for (const other of manifest.files) {
      if (other.deliveryRole !== 'pipeline') continue;
      for (const step of other.observations ?? []) {
        if (!step.path || (step.path !== file.path && !plans.has(step.path))) continue;
        pipelineFound = true;
        related.push({
          label: step.path === file.path ? step.label : `${step.label} via ${step.path}`,
          text: step.text,
          path: other.path,
        });
      }
    }
    if (file.deliveryRole === 'recipe' && !plans.size)
      related.push({
        label: 'Networks',
        text: 'No Compose service here points to this recipe. Its network settings are unknown.',
      });
    if (!pipelineFound)
      related.push({
        label: 'Automation',
        text: 'Atlas found no pipeline that points to this file directly or through Compose. A separate script or service may still use it.',
      });
  }
  for (const p of file.imports.slice(0, 5)) {
    if (facts.some((item) => item.path === p)) continue;
    const target = files.get(p);
    if (!target) continue;
    const label =
      file.role === 'test'
        ? 'Used in this check'
        : target.routeVia === file.path
          ? 'Opens a page'
          : 'Uses';
    related.push({ label, text: `${target.name} · ${filePurpose(target, files)}`, path: p });
  }
  for (const p of file.dependents.slice(0, 3)) {
    const parent = files.get(p);
    const request = parent?.observations?.find((s) => s.path === file.path && !s.reference);
    related.push({
      label: parent?.role === 'test' ? 'Used by a test' : request ? 'Request from' : 'Used by',
      text: request
        ? `${basename(p)} · ${request.text}`
        : `Changes here could affect ${basename(p)}${parent?.route ? ` at ${parent.route}` : ''}.`,
      path: p,
    });
  }
  return {
    purpose,
    facts: unique(facts).filter((step) => step.text !== purpose),
    related: unique(related),
  };
}
