import { parse } from 'yaml';
import { dirname, joinPath } from './paths.ts';
import { listNames } from './text.ts';
import type { AtlasObservation } from './types.ts';

export const COMPOSE = /(^|\/)(?:docker-)?compose(?:[.-][\w.-]+)?\.ya?ml$/i;
export const RECIPE = /(^|\/)(?:Dockerfile(?:[.-][\w.-]+)?|[\w.-]+\.dockerfile)$/i;

type Fields = Record<string, unknown>;

function fields(value: unknown): Fields {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Fields) : {};
}

function names(value: unknown): string[] {
  return (Array.isArray(value) ? value : Object.keys(fields(value))).filter(
    (key): key is string => typeof key === 'string' && /^[\w.-]{1,120}$/.test(key),
  );
}

function localPath(base: string, value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^[\w.-][\w./-]*$/.test(value)) return;
  const path = joinPath(base, value);
  return path.startsWith('../') || path === '..' ? undefined : path;
}

// Keep the program and familiar entry files, never its options, environment or arbitrary arguments.
function program(command: string): string {
  const words = command.match(/^[\s["']*([\w./-]+)(?:["',\s]+([\w./-]+))?/);
  const [, exe, arg] = words ?? [];
  if (!exe || exe.startsWith('-') || /^\s*\w+=/.test(command)) return 'a custom command';
  if (arg && /^(?:start|serve|dev|[\w./-]+\.(?:[cm]?js|ts|py|php|sh|rb|jar))$/.test(arg))
    return `${exe} ${arg}`;
  return exe;
}

export function recipeSteps(source: string): AtlasObservation[] {
  const steps: AtlasObservation[] = [];
  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length && steps.length < 80; i++) {
    const line = i + 1;
    let instruction = lines[i]!.trim();
    if (!instruction || instruction.startsWith('#')) continue;
    while (instruction.endsWith('\\') && i + 1 < lines.length) {
      instruction = `${instruction.slice(0, -1)} ${lines[++i]!.trim()}`;
    }
    const [, op, value = ''] = instruction.match(/^(\w+)\s+(.+)$/) ?? [];
    const add = (label: string, text: string) => steps.push({ label, text, line });
    switch (op?.toUpperCase()) {
      case 'FROM': {
        const [, base, alias] =
          value.match(/^(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+([\w.-]+))?/i) ?? [];
        const image =
          base && /^[\w./:-]+(?:@sha256:[a-f0-9]+)?$/i.test(base)
            ? base
            : 'a base chosen at build time';
        add(
          alias ? `Stage · ${alias}` : 'Starting point',
          `Starts ${steps.length ? 'a new stage' : 'the package'} from ${image}.`,
        );
        break;
      }
      case 'WORKDIR':
        if (/^[\w./-]+$/.test(value))
          add('Working folder', `Runs the following instructions from ${value}.`);
        break;
      case 'COPY':
      case 'ADD': {
        const from = value.match(/--from=([\w./:-]+)/)?.[1];
        const paths = value.replace(/--\S+\s+/g, '').split(/\s+/);
        const dest = paths.pop();
        const safe = dest && paths.length && [...paths, dest].every((p) => /^[\w./*-]+$/.test(p));
        add(
          'Files',
          `Copies ${safe ? listNames(paths) : 'files'} from ${from ? `the ${from} stage or image` : 'the build inputs'}${safe ? ` into ${dest}` : ''}.`,
        );
        break;
      }
      case 'RUN': {
        const actions = [
          /\b(?:npm ci|(?:npm|pnpm|yarn|pip3?|composer|apt-get|apk) (?:install|add))\b/.test(
            value,
          ) && 'installs required software',
          /\b(?:run build|yarn build|pnpm build|go build|cargo build|dotnet publish)\b/.test(
            value,
          ) && 'builds the app',
          /\b(?:npm test|pnpm test|pytest|go test)\b/.test(value) && 'runs automated checks',
        ].filter((x): x is string => Boolean(x));
        add(
          'During the build',
          `Docker ${actions.length ? listNames(actions) : `runs ${program(value)} to prepare the package`}.`,
        );
        break;
      }
      case 'EXPOSE': {
        const ports = value.split(/\s+/).filter((v) => /^\d+(?:\/(?:tcp|udp))?$/.test(v));
        if (ports.length)
          add(
            'Inside the container',
            `Lists port${ports.length > 1 ? 's' : ''} ${listNames(ports)} for the app. This does not open access from outside.`,
          );
        break;
      }
      case 'ENTRYPOINT':
        add('At launch', `Starts ${program(value)} when this stage runs as a container.`);
        break;
      case 'CMD':
        add(
          'Launch default',
          `Sets ${program(value)} as the default command or arguments for the startup program. A service can override this.`,
        );
        break;
      case 'HEALTHCHECK':
        add(
          'Health check',
          /^NONE$/i.test(value)
            ? 'Turns off the inherited health check.'
            : 'Tells Docker how to check whether the running app responds.',
        );
        break;
    }
  }
  if (steps.length === 80)
    steps.push({
      label: 'Long recipe',
      text: 'Showing the first 80 recognized instructions. Open the source for the rest.',
    });
  return steps;
}

function portDescription(port: unknown): string | null {
  const { published, target, host_ip: host } = fields(port);
  const raw = target
    ? `${host ? `${host}:` : ''}${published ? `${published}:` : ''}${target}`
    : String(port);
  const match = raw.match(/^(?:(?:(\d+(?:\.\d+){3}):)?(\d+):)?(\d+)(\/(?:tcp|udp))?$/);
  if (!match) return null;
  const [, ip, outside, inside, protocol = ''] = match;
  return outside
    ? `Forwards ${ip === '127.0.0.1' ? 'local-only' : 'host'} port ${outside} to port ${inside}${protocol} inside.`
    : `Lets Docker choose a host port for port ${inside}${protocol} inside.`;
}

function composeSteps(path: string, config: Fields, files: ReadonlyMap<string, string | null>) {
  const steps: AtlasObservation[] = [];
  const services = fields(config.services);
  const networks = fields(config.networks);
  const members = new Map<string, string[]>();
  for (const network of names(networks)) members.set(network, []);
  for (const name of names(services)) {
    const service = fields(services[name]);
    const build = fields(service.build);
    const context = localPath(
      dirname(path),
      typeof service.build === 'string' ? service.build : (build.context ?? '.'),
    );
    const recipe =
      context !== undefined && service.build && !build.dockerfile_inline
        ? localPath(context, build.dockerfile ?? 'Dockerfile')
        : undefined;
    const image =
      typeof service.image === 'string' && /^[\w./:-]+$/.test(service.image) ? service.image : null;
    const parts = [
      service.build
        ? `Defines how to build ${name}${recipe ? ` with ${recipe}` : ''}.`
        : image
          ? `Runs ${name} from the ready-made image ${image}.`
          : `Defines a service called ${name}.`,
    ];
    const deps = names(service.depends_on);
    if (deps.length) parts.push(`Starts after ${listNames(deps)}.`);
    if (Array.isArray(service.ports)) {
      for (const port of service.ports) {
        const text = portDescription(port);
        if (text) parts.push(text);
      }
    }
    const joined = service.network_mode
      ? []
      : service.networks == null
        ? ['default']
        : names(service.networks);
    if (service.network_mode) {
      parts.push(
        service.network_mode === 'none'
          ? 'Disables networking.'
          : service.network_mode === 'host'
            ? 'Shares the host network directly.'
            : 'Uses a separate network mode.',
      );
    } else {
      if (joined.length) parts.push(`Joins ${listNames(joined)}.`);
      for (const net of joined) {
        const group = members.get(net) ?? [];
        group.push(name);
        members.set(net, group);
      }
    }
    steps.push({
      label: `Service · ${name}`,
      text: parts.join(' '),
      networks: joined,
      ...(recipe && files.has(recipe) ? { path: recipe, reference: 'recipe' } : {}),
    });
  }
  for (const [key, group] of members) {
    const net = fields(networks[key]);
    const name = typeof net.name === 'string' && /^[\w.-]+$/.test(net.name) ? net.name : key;
    const driver =
      typeof net.driver === 'string' && /^[\w.-]+$/.test(net.driver) ? ` (${net.driver})` : '';
    const undeclared = key !== 'default' && !Object.hasOwn(networks, key);
    const action =
      net.external === true
        ? `Reuses an existing network called ${name}; Compose does not create it.`
        : undeclared
          ? `This file refers to ${name} but does not define it.`
          : !group.length
            ? `Declares the ${name} network${driver}.`
            : `Compose sets up the ${name} network${driver} when needed.`;
    const peers = undeclared
      ? `Listed members: ${listNames(group)}.`
      : group.length > 1
        ? `${listNames(group, 12)} can reach one another by service name.`
        : group.length
          ? `Only ${group[0]} is listed here.`
          : 'No service joins it in this file.';
    steps.push({
      label: `Network · ${key}`,
      networkKey: key,
      text: `${action} ${peers}${net.internal === true ? ' This network is isolated from the outside.' : ''}`,
    });
  }
  return steps;
}

function pipelineSteps(config: Fields, files: ReadonlyMap<string, string | null>, gitlab: boolean) {
  const steps: AtlasObservation[] = [];
  const triggers = typeof config.on === 'string' ? names([config.on]) : names(config.on);
  const events: Record<string, string> = {
    push: 'a push of code',
    pull_request: 'a proposed change',
    workflow_dispatch: 'a manual start',
    schedule: 'a schedule',
    release: 'a release',
    workflow_call: 'a call from another workflow',
  };
  if (triggers.length) {
    const branches = names(fields(fields(config.on).push).branches);
    steps.push({
      label: 'When it starts',
      text: `Can run on ${listNames(triggers.map((key) => (Object.hasOwn(events, key) ? events[key]! : key)))}.${branches.length ? ` Push branches: ${listNames(branches)}.` : ''}`,
    });
  }
  const jobs = gitlab ? config : fields(config.jobs);
  for (const name of names(jobs)) {
    const job = fields(jobs[name]);
    const actions =
      gitlab && job.script
        ? [
            {
              run: [job.script]
                .flat()
                .filter((s) => typeof s === 'string')
                .join('\n'),
            },
          ]
        : job.steps;
    if (!Array.isArray(actions)) continue;
    const label = `Job · ${name}`;
    const needs = typeof job.needs === 'string' ? names([job.needs]) : names(job.needs);
    if (needs.length) steps.push({ label, text: `Waits for ${listNames(needs)} to finish.` });
    const directory = (v: unknown) => fields(fields(v).run)['working-directory'];
    for (const action of actions) {
      const step = fields(action);
      const options = fields(step.with);
      const record = (text: string, path?: string, reference: 'recipe' | 'compose' = 'recipe') => {
        steps.push({ label, text, ...(path && files.has(path) ? { path, reference } : {}) });
      };
      if (typeof step.uses === 'string' && /^actions\/checkout@/.test(step.uses)) {
        record('Gets a copy of the project files.');
      }
      if (
        typeof step.uses === 'string' &&
        /(?:setup-node|setup-pnpm|pnpm\/action-setup|setup-python|setup-go)@/.test(step.uses)
      ) {
        record('Sets up the tools needed to run the project.');
      }
      if (
        typeof step.uses === 'string' &&
        /^cloudflare\/wrangler-action@/.test(step.uses) &&
        typeof options.command === 'string' &&
        /^(?:pages )?deploy\b/.test(options.command)
      ) {
        record('Asks Cloudflare to publish the site if this step runs.');
      }
      if (typeof step.uses === 'string' && /^changesets\/action@/.test(step.uses)) {
        record('Prepares a new version for review or publication.');
      }
      if (typeof step.uses === 'string' && /^docker\/build-push-action@/.test(step.uses)) {
        const dir = localPath('', options.context ?? '.');
        const path = options.file
          ? localPath('', options.file)
          : dir !== undefined
            ? joinPath(dir, 'Dockerfile')
            : undefined;
        record(
          `Builds a Docker image${path ? ` using ${path}` : ''}.${String(options.push) === 'true' ? ' Sends it to an image registry for others to download.' : ''}`,
          path,
        );
      }
      if (typeof step.run !== 'string') continue;
      let cwd = localPath(
        '',
        step['working-directory'] ?? directory(job.defaults) ?? directory(config.defaults) ?? '.',
      );
      for (const command of step.run.replace(/\\\r?\n/g, ' ').split(/&&|;|\r?\n/)) {
        const args = command.trim().replace(/['"]/g, '').split(/\s+/);
        const flag = (key: string) =>
          args.includes(key)
            ? args[args.indexOf(key) + 1]
            : args.find((arg) => arg.startsWith(`${key}=`))?.slice(key.length + 1);
        if (args[0] === 'cd') cwd = cwd !== undefined ? localPath(cwd, args[1]) : undefined;
        if (/^docker (?:buildx )?(?:image )?build(?: |$)/.test(args.join(' '))) {
          const file = flag('-f') ?? flag('--file');
          const context = cwd !== undefined ? localPath(cwd, args.at(-1)) : undefined;
          const path =
            file && cwd !== undefined
              ? localPath(cwd, file)
              : context !== undefined
                ? joinPath(context, 'Dockerfile')
                : undefined;
          record(
            `Builds a Docker image${path ? ` using ${path}` : ''}.${args.includes('--push') ? ' Publishes the image to a registry.' : ''}`,
            path,
          );
        } else if (/^docker[ -]compose /.test(args.join(' '))) {
          const file = flag('-f') ?? flag('--file');
          const path =
            cwd === undefined
              ? undefined
              : file
                ? localPath(cwd, file)
                : ['compose.yaml', 'compose.yml', 'docker-compose.yaml', 'docker-compose.yml']
                    .map((f) => joinPath(cwd!, f))
                    .find((p) => files.has(p));
          const task = args.includes('up')
            ? 'Starts services'
            : args.includes('build')
              ? 'Builds services'
              : 'Uses the service plan';
          record(`${task} with Docker Compose${path ? ` (${path})` : ''}.`, path, 'compose');
        } else if (/^docker push /.test(command.trim()))
          record('Publishes an image so another machine can download it.');
        else if (/^(?:npm ci|(?:npm|pnpm|yarn|bun) install)\b/.test(command.trim()))
          record('Installs the software the project needs.');
        else if (/^(?:npm|pnpm|yarn|bun) (?:run )?lint\b/.test(command.trim()))
          record('Looks for common coding mistakes.');
        else if (/^(?:npm|pnpm|yarn|bun) (?:run )?typecheck\b/.test(command.trim()))
          record(
            'Checks that different parts of the project agree on the information they exchange.',
          );
        else if (
          /^(?:npm|pnpm|yarn|bun|cargo|go|flutter) (?:run )?test\b|^pytest\b/.test(command.trim())
        )
          record('Runs tests to catch mistakes before a release.');
        else if (/^(?:npm|pnpm|yarn|bun|cargo|go|flutter) (?:run )?build\b/.test(command.trim()))
          record('Builds the project into a form that can be run or distributed.');
        else if (
          /^(?:kubectl apply|flyctl deploy|vercel deploy|firebase deploy|wrangler deploy)\b/.test(
            command.trim(),
          )
        )
          record(`Asks ${args[0]} to apply a deployment. This does not confirm it succeeded.`);
      }
    }
  }
  const seen = new Set<string>();
  return steps.filter((step) => {
    const key = `${step.label}\0${step.text}\0${step.path ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function configurationSteps(
  path: string,
  source: string,
  files: ReadonlyMap<string, string | null>,
  compose: boolean,
): AtlasObservation[] {
  try {
    const config = fields(parse(source, { maxAliasCount: 30, merge: true, logLevel: 'silent' }));
    return compose
      ? composeSteps(path, config, files)
      : pipelineSteps(config, files, path === '.gitlab-ci.yml');
  } catch {
    // Malformed or templated YAML must not prevent analysis of the rest of the project.
    return [];
  }
}
