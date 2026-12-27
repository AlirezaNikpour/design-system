import type {
  AtlasEdge,
  AtlasFile,
  AtlasHotspotCandidate,
  AtlasPerspective,
  AtlasPerspectiveEdge,
  AtlasPerspectiveId,
  AtlasPerspectiveNode,
  AtlasProjectKind,
  AtlasProjectProfile,
  AtlasSafetyOverlay,
  AtlasSystemMap,
} from './types.ts';
import {
  gapsPerspective,
  graphJourney,
  impactPerspective,
  languagesPerspective,
  orphansPerspective,
  outsidePerspective,
  startPerspective,
} from './lenses.ts';
import {
  briefPerspective,
  controlPerspective,
  failurePerspective,
  localPerspective,
  runtimePerspective,
  seamsPerspective,
  statePerspective,
  wordsPerspective,
} from './views.ts';
import {
  buildPerspective,
  concurrencyPerspective,
  costPerspective,
  observePerspective,
  planPerspective,
  timePerspective,
  trustPerspective,
  unknownPerspective,
} from './planning.ts';
import {
  actorsPerspective,
  dependenciesPerspective,
  environmentsPerspective,
  questionsPerspective,
} from './horizon.ts';
import {
  examplesPerspective,
  generatedPerspective,
  handoffsPerspective,
  hotpathPerspective,
  lifecyclePerspective,
  lineagePerspective,
  ownershipPerspective,
  permissionsPerspective,
  recoveryPerspective,
  secretsPerspective,
  supplyPerspective,
} from './outlook.ts';
import {
  assumptionsPerspective,
  changePerspective,
  compatPerspective,
  configPerspective,
  couplingPerspective,
  decisionsPerspective,
  eventsPerspective,
  humanPerspective,
  interfacesPerspective,
  layeringPerspective,
  outcomePerspective,
  privacyPerspective,
  purposePerspective,
  qualityPerspective,
  runbookPerspective,
  tensionPerspective,
} from './reading.ts';
import {
  compliancePerspective,
  evolutionPerspective,
  feedbackPerspective,
  invariantsPerspective,
  localePerspective,
  performancePerspective,
  tenancyPerspective,
  topologyPerspective,
  workshopPerspective,
} from './compass.ts';
import {
  devicePerspective,
  experimentPerspective,
  firstRunPerspective,
  integrationsPerspective,
  moneyPerspective,
  promisePerspective,
  releasePerspective,
  safetyPerspective,
  schedulePerspective,
  syncPerspective,
} from './reach.ts';

function groupEdges(
  edges: readonly Pick<AtlasEdge, 'from' | 'to'>[],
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
  weight = files.length,
): AtlasPerspectiveNode {
  return { id, label, kind, files: [...files], weight, detail };
}

function perspective(
  id: AtlasPerspectiveId,
  label: string,
  summary: string,
  nodes: AtlasPerspectiveNode[],
  edges: AtlasPerspectiveEdge[],
): AtlasPerspective {
  return { id, label, summary, nodes, edges };
}

function takeBuckets(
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

const EXTRA_SHAPE: Partial<Record<AtlasProjectKind, { label: string; summary: string }>> = {
  rag: { label: 'Retrieval', summary: 'Sources, embeddings, indexes, and the answers they feed.' },
  eval: { label: 'Eval', summary: 'Cases, scorers, runs, and the reports they write.' },
  crawler: { label: 'Crawl', summary: 'Seeds, fetchers, parsers, and the store they fill.' },
  dashboard: { label: 'Console', summary: 'Screens, tables, and the actions an operator takes.' },
  ledger: { label: 'Books', summary: 'Accounts, journals, postings, and reconciliation.' },
  healthcare: { label: 'Care', summary: 'Patients, records, orders, and the systems around them.' },
  xr: { label: 'Space', summary: 'Scenes, tracking, input, and the session a person enters.' },
  vision: { label: 'Vision', summary: 'Capture, models, detections, and the outputs they write.' },
  speech: {
    label: 'Voice',
    summary: 'Audio in, recognition or synthesis, and the text or speech out.',
  },
  pwa: { label: 'App', summary: 'Screens, offline cache, and the installable shell.' },
  lsp: {
    label: 'Language',
    summary: 'Protocol handlers, analysis, and the editor features they serve.',
  },
  linter: { label: 'Rules', summary: 'Rules, config, and the files a check reports on.' },
  serving: { label: 'Serving', summary: 'Model load, request path, batching, and health.' },
  dataapp: { label: 'Notebook app', summary: 'Inputs, views, and the data the app explores.' },
  research: {
    label: 'Paper',
    summary: 'Claims, methods, figures, and the code that reproduces them.',
  },
  chat: { label: 'Chat', summary: 'Rooms, messages, presence, and delivery.' },
  webrtc: { label: 'Media', summary: 'Signaling, peers, tracks, and the session they share.' },
  gpu: { label: 'Kernels', summary: 'Host code, device kernels, and the buffers they share.' },
  hpc: { label: 'Cluster', summary: 'Jobs, ranks, shared data, and the scheduler around them.' },
  crm: { label: 'Desk', summary: 'People, tickets, conversations, and the actions on them.' },
  pos: { label: 'Till', summary: 'Catalog, cart, tender, and the receipt that closes a sale.' },
  logistics: {
    label: 'Fleet',
    summary: 'Orders, routes, vehicles, and the events that move them.',
  },
  privacy: {
    label: 'Consent',
    summary: 'Notices, choices, retention, and the requests people make.',
  },
  sre: { label: 'Reliability', summary: 'SLOs, alerts, runbooks, and the incidents they close.' },
  terraform: {
    label: 'Stack',
    summary: 'Modules, variables, outputs, and the providers they call.',
  },
  kubernetes: {
    label: 'Cluster',
    summary: 'Workloads, services, config, and the manifests that declare them.',
  },
  shopify: {
    label: 'Theme',
    summary: 'Templates, sections, snippets, and the storefront they render.',
  },
  laravel: { label: 'App', summary: 'Routes, controllers, models, jobs, and Blade views.' },
  rails: { label: 'App', summary: 'Routes, controllers, models, jobs, and views.' },
  django: { label: 'App', summary: 'URLs, views, models, templates, and management commands.' },
};

const EXTRA_SURFACE: Partial<Record<AtlasProjectKind, { label: string; summary: string }>> = {
  rag: { label: 'Ask', summary: 'The query, chat, or API a person uses to retrieve an answer.' },
  eval: { label: 'Run', summary: 'The command or job that starts an eval.' },
  crawler: { label: 'Seeds', summary: 'The URLs, sitemaps, or commands that start a crawl.' },
  dashboard: { label: 'Screens', summary: 'The pages an operator opens first.' },
  ledger: { label: 'Post', summary: 'The entries and APIs that write money or stock.' },
  healthcare: { label: 'Intake', summary: 'The records and APIs a clinic or device sends in.' },
  xr: { label: 'Enter', summary: 'The scene or session a person puts on.' },
  vision: { label: 'Capture', summary: 'Cameras, uploads, and the frames the model sees.' },
  speech: { label: 'Listen', summary: 'The audio a person or device sends in.' },
  pwa: { label: 'Open', summary: 'The first screen and the installable shell.' },
  lsp: { label: 'Editor', summary: 'The protocol messages an editor sends.' },
  linter: { label: 'Check', summary: 'The command or editor hook that starts a lint.' },
  serving: { label: 'Infer', summary: 'The predict or generate endpoint.' },
  dataapp: { label: 'Explore', summary: 'The first view a person opens.' },
  research: { label: 'Claim', summary: 'The paper, abstract, and figures a reader sees first.' },
  chat: { label: 'Inbox', summary: 'The rooms and messages a person opens.' },
  webrtc: { label: 'Join', summary: 'The signaling and session a peer joins.' },
  gpu: { label: 'Launch', summary: 'The host entry that starts device work.' },
  hpc: { label: 'Submit', summary: 'The job script or command that enters the cluster.' },
  crm: { label: 'Queue', summary: 'The inbox or ticket list a person works.' },
  pos: { label: 'Sale', summary: 'The till screen and the tender path.' },
  logistics: { label: 'Dispatch', summary: 'The orders and routes an operator sends out.' },
  privacy: { label: 'Choice', summary: 'The notice and consent a person sees.' },
  sre: { label: 'Alert', summary: 'The SLO, alert, or runbook an on-call opens.' },
  terraform: { label: 'Apply', summary: 'Root modules and the variables an operator sets.' },
  kubernetes: { label: 'Apply', summary: 'The manifests and commands that change the cluster.' },
  shopify: { label: 'Storefront', summary: 'The templates a shopper actually opens.' },
  laravel: { label: 'Routes', summary: 'The web and API routes a request hits first.' },
  rails: { label: 'Routes', summary: 'The routes a request hits first.' },
  django: { label: 'URLs', summary: 'The URL patterns a request hits first.' },
};

const EXTRA_JOURNEY: Partial<Record<AtlasProjectKind, { label: string; summary: string }>> = {
  rag: { label: 'Answer path', summary: 'How a question becomes a retrieved, grounded answer.' },
  eval: {
    label: 'Score path',
    summary: 'How a case moves from input, through the system, to a score.',
  },
  crawler: { label: 'Crawl path', summary: 'How a seed becomes a fetched, parsed, stored page.' },
  dashboard: {
    label: 'Operator path',
    summary: 'How an operator action reaches data and a result.',
  },
  ledger: { label: 'Posting path', summary: 'How a transaction becomes balanced ledger entries.' },
  healthcare: {
    label: 'Care path',
    summary: 'How a record moves from intake to the chart and orders.',
  },
  xr: { label: 'Session path', summary: 'How tracking and input become a frame in the headset.' },
  vision: { label: 'Detect path', summary: 'How a frame becomes a detection and an output.' },
  speech: { label: 'Voice path', summary: 'How audio becomes text, or text becomes speech.' },
  pwa: { label: 'Open path', summary: 'How a visit uses the cache, then the network.' },
  lsp: { label: 'Edit path', summary: 'How an editor request becomes analysis and a response.' },
  linter: { label: 'Check path', summary: 'How a file is parsed, checked, and reported.' },
  serving: { label: 'Infer path', summary: 'How a request loads a model and returns a result.' },
  dataapp: {
    label: 'Explore path',
    summary: 'How an input changes the view and the data behind it.',
  },
  research: {
    label: 'Reproduce path',
    summary: 'How a claim is backed by code, data, and a figure.',
  },
  chat: { label: 'Message path', summary: 'How a message is stored, fanned out, and delivered.' },
  webrtc: { label: 'Media path', summary: 'How signaling sets up tracks between peers.' },
  gpu: { label: 'Kernel path', summary: 'How host code launches a kernel and reads the result.' },
  hpc: { label: 'Job path', summary: 'How a submitted job is scheduled, run, and collected.' },
  crm: { label: 'Ticket path', summary: 'How a request becomes a ticket, a reply, and a close.' },
  pos: { label: 'Sale path', summary: 'How a cart becomes tender, a receipt, and a ledger write.' },
  logistics: {
    label: 'Move path',
    summary: 'How an order becomes a route, a trip, and a delivery.',
  },
  privacy: { label: 'Choice path', summary: 'How a notice becomes a stored choice and later use.' },
  sre: { label: 'Incident path', summary: 'How an alert becomes a runbook step and a recovery.' },
  terraform: {
    label: 'Apply path',
    summary: 'How a variable becomes a planned change and a resource.',
  },
  kubernetes: {
    label: 'Rollout path',
    summary: 'How a manifest becomes a running workload and a service.',
  },
  shopify: {
    label: 'Shop path',
    summary: 'How a shopper moves from a template to a product and a cart.',
  },
  laravel: {
    label: 'Request',
    summary: 'How a request moves from a route, through a controller, to a model and a view.',
  },
  rails: {
    label: 'Request',
    summary: 'How a request moves from a route, through a controller, to a model and a view.',
  },
  django: {
    label: 'Request',
    summary: 'How a request moves from a URL, through a view, to a model and a template.',
  },
};

function shapeCopy(kind: AtlasProjectKind): { label: string; summary: string } {
  if (EXTRA_SHAPE[kind]) return EXTRA_SHAPE[kind]!;
  if (kind === 'game') {
    return {
      label: 'Anatomy',
      summary: 'Scenes, scripts, assets, and the engine files around them.',
    };
  }
  if (kind === 'data') {
    return {
      label: 'Pipeline',
      summary: 'Sources, transforms, models, and the outputs they feed.',
    };
  }
  if (kind === 'infra') {
    return {
      label: 'Topology',
      summary: 'Modules, environments, and the automation that applies them.',
    };
  }
  if (kind === 'library') {
    return { label: 'Package', summary: 'Public entry, internals, examples, tests, and docs.' };
  }
  if (kind === 'embedded') {
    return { label: 'Board', summary: 'Firmware, drivers, board config, and host tools.' };
  }
  if (kind === 'mobile') {
    return { label: 'App', summary: 'Screens, navigation, services, and the native shell.' };
  }
  if (kind === 'desktop') {
    return { label: 'App', summary: 'Windows, the desktop shell, services, and packaging.' };
  }
  if (kind === 'cli') {
    return { label: 'Tool', summary: 'Commands, the core they call, and how the tool is shipped.' };
  }
  if (kind === 'docs') {
    return { label: 'Book', summary: 'Guides, reference pages, examples, and site config.' };
  }
  if (kind === 'monorepo') {
    return {
      label: 'Workspace',
      summary: 'Apps, packages, services, and the tooling around them.',
    };
  }
  if (kind === 'extension') {
    return {
      label: 'Extension',
      summary: 'Manifest, background work, content scripts, and the popup.',
    };
  }
  if (kind === 'plugin') {
    return { label: 'Plugin', summary: 'Activation, commands, UI, and the host API it calls.' };
  }
  if (kind === 'cms') {
    return { label: 'Site', summary: 'Theme, templates, plugins, and the content they render.' };
  }
  if (kind === 'chain') {
    return { label: 'Contracts', summary: 'Contracts, scripts, tests, and deploy config.' };
  }
  if (kind === 'bot') {
    return { label: 'Bot', summary: 'Commands, handlers, and the services the bot calls.' };
  }
  if (kind === 'ml') {
    return {
      label: 'Training',
      summary: 'Data, training, evaluation, and the model artifacts they produce.',
    };
  }
  if (kind === 'science') {
    return {
      label: 'Study',
      summary: 'Notebooks, analysis scripts, data, and the figures they write.',
    };
  }
  if (kind === 'robotics') {
    return {
      label: 'Robot',
      summary: 'Description, launch, control, and the nodes that talk to hardware.',
    };
  }
  if (kind === 'hardware') {
    return {
      label: 'Board',
      summary: 'RTL, constraints, testbenches, and the scripts that build them.',
    };
  }
  if (kind === 'commerce') {
    return { label: 'Store', summary: 'Storefront, catalog, checkout, and the theme around them.' };
  }
  if (kind === 'serverless') {
    return {
      label: 'Functions',
      summary: 'Handlers, shared code, and the deploy config that publishes them.',
    };
  }
  if (kind === 'streaming') {
    return {
      label: 'Stream',
      summary: 'Producers, consumers, transforms, and the topics between them.',
    };
  }
  if (kind === 'kernel') {
    return {
      label: 'System',
      summary: 'Boot, drivers, core subsystems, and the build that links them.',
    };
  }
  if (kind === 'compiler') {
    return { label: 'Language', summary: 'Lexer, parser, analysis, and the code the tool emits.' };
  }
  if (kind === 'automation') {
    return { label: 'Workflows', summary: 'Triggers, jobs, and the scripts those jobs run.' };
  }
  if (kind === 'agent') {
    return {
      label: 'Agent',
      summary: 'Prompts, tools, memory, and the model calls that drive the loop.',
    };
  }
  if (kind === 'realtime') {
    return {
      label: 'Live',
      summary: 'Sockets, channels, presence, and the handlers that keep clients in sync.',
    };
  }
  if (kind === 'media') {
    return {
      label: 'Media',
      summary: 'Ingest, processing, codecs, and the outputs the pipeline writes.',
    };
  }
  if (kind === 'wasm') {
    return {
      label: 'Module',
      summary: 'Wasm sources, host bindings, and the package that ships them.',
    };
  }
  if (kind === 'operator') {
    return {
      label: 'Operator',
      summary: 'CRDs, reconcilers, and the cluster resources they manage.',
    };
  }
  if (kind === 'simulation') {
    return {
      label: 'Simulation',
      summary: 'World setup, physics, scenarios, and the results they write.',
    };
  }
  if (kind === 'analytics') {
    return {
      label: 'Analytics',
      summary: 'Sources, transforms, dashboards, and the reports people read.',
    };
  }
  if (kind === 'search') {
    return {
      label: 'Search',
      summary: 'Indexing, query, ranking, and the documents they serve.',
    };
  }
  if (kind === 'notebook') {
    return {
      label: 'Notebooks',
      summary: 'Notebooks, data, figures, and the scripts around them.',
    };
  }
  if (kind === 'design-system') {
    return {
      label: 'System',
      summary: 'Tokens, components, docs, and the packages that publish them.',
    };
  }
  if (kind === 'sdk') {
    return { label: 'SDK', summary: 'Public client, generated code, examples, and tests.' };
  }
  if (kind === 'iot') {
    return { label: 'Devices', summary: 'Devices, messages, gateways, and the cloud side.' };
  }
  if (kind === 'graphics') {
    return { label: 'Render', summary: 'Scenes, shaders, assets, and the frame loop.' };
  }
  if (kind === 'audio') {
    return { label: 'Audio', summary: 'Sources, processing, plugins, and the host they run in.' };
  }
  if (kind === 'pcb') {
    return { label: 'Board', summary: 'Schematics, layout, libraries, and fabrication outputs.' };
  }
  if (kind === 'action') {
    return {
      label: 'Action',
      summary: 'Inputs, the action entry, and the workflow that calls it.',
    };
  }
  if (kind === 'protocol') {
    return {
      label: 'Spec',
      summary: 'The contract, generated code, and the examples that use it.',
    };
  }
  if (kind === 'proxy') {
    return {
      label: 'Gateway',
      summary: 'Listeners, routes, upstreams, and the certs around them.',
    };
  }
  if (kind === 'observability') {
    return { label: 'Signals', summary: 'Dashboards, alerts, rules, and the sources they read.' };
  }
  if (kind === 'home') {
    return { label: 'Home', summary: 'Devices, automations, scripts, and the integrations.' };
  }
  if (kind === 'cad') {
    return {
      label: 'Model',
      summary: 'Parts, assemblies, drawings, and the exports they produce.',
    };
  }
  if (kind === 'nix') {
    return {
      label: 'Flake',
      summary: 'Flake outputs, modules, packages, and the lock that pins them.',
    };
  }
  if (kind === 'workflow') {
    return { label: 'Runs', summary: 'DAGs, tasks, schedules, and the workers that execute them.' };
  }
  if (kind === 'devtools') {
    return { label: 'Tool', summary: 'Commands, analysis, and the editor or CLI surface.' };
  }
  if (kind === 'static-site') {
    return { label: 'Site', summary: 'Content, layouts, and the generator that publishes them.' };
  }
  if (kind === 'gis') {
    return { label: 'Map', summary: 'Layers, transforms, and the maps or tiles they feed.' };
  }
  if (kind === 'bio') {
    return { label: 'Pipeline', summary: 'Samples, workflow steps, and the results they write.' };
  }
  if (kind === 'mlops') {
    return { label: 'Models', summary: 'Training artifacts, tracking, serving, and evaluation.' };
  }
  if (kind === 'mcp') {
    return { label: 'Server', summary: 'Tools, resources, prompts, and the host that calls them.' };
  }
  if (kind === 'gitops') {
    return { label: 'Fleet', summary: 'Clusters, apps, and the controllers that apply them.' };
  }
  if (kind === 'database') {
    return { label: 'Engine', summary: 'Query, planning, storage, and recovery.' };
  }
  if (kind === 'editor') {
    return { label: 'Editor', summary: 'Buffers, commands, UI, and persistence.' };
  }
  if (kind === 'mod') {
    return { label: 'Mod', summary: 'Hooks, content, and the game API the mod uses.' };
  }
  if (kind === 'book') {
    return { label: 'Book', summary: 'Chapters, figures, and the sources that build them.' };
  }
  if (kind === 'payments') {
    return { label: 'Ledger', summary: 'Checkout, webhooks, ledger entries, and reconciliation.' };
  }
  if (kind === 'identity') {
    return { label: 'Identity', summary: 'Sign-in, tokens, sessions, and consent.' };
  }
  if (kind === 'course') {
    return { label: 'Course', summary: 'Lessons, exercises, and the material around them.' };
  }
  if (kind === 'dataset') {
    return { label: 'Dataset', summary: 'Source files, schemas, and the notes that explain them.' };
  }
  if (kind === 'industrial') {
    return { label: 'Plant', summary: 'Controllers, fieldbus, HMI, and safety interlocks.' };
  }
  if (kind === 'microservices') {
    return {
      label: 'Services',
      summary: 'The services, shared libraries, and the contracts between them.',
    };
  }
  if (kind === 'etl') {
    return { label: 'Pipeline', summary: 'Extract, transform, load, and the checks around them.' };
  }
  if (kind === 'queue') {
    return { label: 'Broker', summary: 'Producers, queues, consumers, and the jobs they run.' };
  }
  return {
    label: 'Shape',
    summary: 'What this project is made of, grouped by the job each part does.',
  };
}

function surfaceCopy(kind: AtlasProjectKind): { label: string; summary: string } {
  if (EXTRA_SURFACE[kind]) return EXTRA_SURFACE[kind]!;
  if (kind === 'library') {
    return {
      label: 'Public API',
      summary: 'The files another package or a person imports first.',
    };
  }
  if (kind === 'cli') {
    return { label: 'Commands', summary: 'The commands and entry files a person runs.' };
  }
  if (kind === 'game') {
    return { label: 'Play', summary: 'Scenes, input, and the loop a player actually reaches.' };
  }
  if (kind === 'data') {
    return { label: 'Inputs', summary: 'Where data enters, and the outputs the pipeline writes.' };
  }
  if (kind === 'infra') {
    return { label: 'Apply', summary: 'Root modules, environments, and pipeline entry points.' };
  }
  if (kind === 'extension' || kind === 'plugin') {
    return { label: 'Hooks', summary: 'The surfaces the host app or browser loads.' };
  }
  if (kind === 'embedded') {
    return { label: 'Device', summary: 'Boot, pins, and the host tools that talk to the board.' };
  }
  if (kind === 'api') {
    return {
      label: 'Callers',
      summary: 'Endpoints, jobs, and other ways a client reaches the service.',
    };
  }
  if (kind === 'mobile' || kind === 'desktop') {
    return { label: 'Screens', summary: 'The screens and windows a person opens first.' };
  }
  if (kind === 'website' || kind === 'web-app') {
    return { label: 'Pages', summary: 'Pages, screens, and the endpoints those pages call.' };
  }
  if (kind === 'docs') {
    return { label: 'Contents', summary: 'The pages a reader opens, and the examples they run.' };
  }
  if (kind === 'cms') {
    return { label: 'Pages', summary: 'Templates and routes a visitor or editor reaches.' };
  }
  if (kind === 'chain') {
    return { label: 'Contracts', summary: 'The contracts and scripts a caller or wallet reaches.' };
  }
  if (kind === 'bot') {
    return { label: 'Commands', summary: 'The commands and events the bot listens for.' };
  }
  if (kind === 'ml') {
    return {
      label: 'Inputs',
      summary: 'Datasets, training entry points, and the models they produce.',
    };
  }
  if (kind === 'science') {
    return { label: 'Analysis', summary: 'The scripts and notebooks a researcher opens first.' };
  }
  if (kind === 'robotics') {
    return {
      label: 'Launch',
      summary: 'Launch files, nodes, and the interfaces the robot exposes.',
    };
  }
  if (kind === 'hardware') {
    return {
      label: 'Pins',
      summary: 'Top modules, constraints, and the testbenches that drive them.',
    };
  }
  if (kind === 'commerce') {
    return {
      label: 'Storefront',
      summary: 'The pages, templates, and checkout a shopper reaches.',
    };
  }
  if (kind === 'serverless') {
    return { label: 'Handlers', summary: 'The functions an event or an HTTP call invokes.' };
  }
  if (kind === 'streaming') {
    return {
      label: 'Topics',
      summary: 'Producers, consumers, and the streams that enter the system.',
    };
  }
  if (kind === 'kernel') {
    return { label: 'Boot', summary: 'Boot, syscalls, and the drivers the machine loads.' };
  }
  if (kind === 'compiler') {
    return { label: 'Source', summary: 'The files a compiler or language tool reads first.' };
  }
  if (kind === 'automation') {
    return { label: 'Triggers', summary: 'The workflows and events that start the automation.' };
  }
  if (kind === 'agent') {
    return { label: 'Turns', summary: 'The chats, tools, and jobs that start an agent turn.' };
  }
  if (kind === 'realtime') {
    return { label: 'Sockets', summary: 'The connections and channels a client opens.' };
  }
  if (kind === 'media') {
    return { label: 'Ingest', summary: 'Where media enters, and the jobs that process it.' };
  }
  if (kind === 'wasm') {
    return { label: 'Exports', summary: 'The host bindings and functions the module exposes.' };
  }
  if (kind === 'operator') {
    return { label: 'Reconcile', summary: 'The resources and events that start a reconcile.' };
  }
  if (kind === 'simulation') {
    return { label: 'Scenarios', summary: 'The scenarios and configs a run starts from.' };
  }
  if (kind === 'analytics') {
    return { label: 'Dashboards', summary: 'The dashboards and reports a person opens.' };
  }
  if (kind === 'search') {
    return { label: 'Queries', summary: 'The query entry and the indexers that feed it.' };
  }
  if (kind === 'notebook') {
    return { label: 'Notebooks', summary: 'The notebooks a researcher opens first.' };
  }
  if (kind === 'design-system') {
    return { label: 'Components', summary: 'The components and tokens other apps import.' };
  }
  if (kind === 'sdk') {
    return { label: 'Client', summary: 'The public client other packages call.' };
  }
  if (kind === 'iot' || kind === 'home') {
    return { label: 'Devices', summary: 'The devices and automations that start the work.' };
  }
  if (kind === 'graphics') {
    return { label: 'Frame', summary: 'The scene and loop a viewer actually sees.' };
  }
  if (kind === 'audio') {
    return { label: 'Input', summary: 'The audio input, plugin host, or editor a person opens.' };
  }
  if (kind === 'pcb' || kind === 'cad') {
    return { label: 'Design', summary: 'The drawings and models a person opens first.' };
  }
  if (kind === 'action') {
    return { label: 'Inputs', summary: 'The action inputs and the workflow that invokes them.' };
  }
  if (kind === 'protocol') {
    return { label: 'Contract', summary: 'The spec other services and clients depend on.' };
  }
  if (kind === 'proxy') {
    return { label: 'Listeners', summary: 'The ports and routes traffic hits first.' };
  }
  if (kind === 'observability') {
    return { label: 'Dashboards', summary: 'The dashboards and alerts a person opens.' };
  }
  if (kind === 'nix') {
    return { label: 'Outputs', summary: 'The flake outputs a machine or developer builds.' };
  }
  if (kind === 'workflow') {
    return { label: 'Triggers', summary: 'The DAGs, schedules, and events that start a run.' };
  }
  if (kind === 'devtools') {
    return {
      label: 'Commands',
      summary: 'The CLI, language server, or editor hook a developer runs.',
    };
  }
  if (kind === 'static-site' || kind === 'book' || kind === 'course') {
    return { label: 'Pages', summary: 'The pages, chapters, or lessons a reader opens.' };
  }
  if (kind === 'gis' || kind === 'bio' || kind === 'dataset') {
    return { label: 'Inputs', summary: 'The datasets and sources the analysis starts from.' };
  }
  if (kind === 'mlops') {
    return {
      label: 'Serving',
      summary: 'The model endpoints, trackers, and pipelines a run uses.',
    };
  }
  if (kind === 'mcp') {
    return { label: 'Tools', summary: 'The tools and resources an MCP client can call.' };
  }
  if (kind === 'gitops') {
    return {
      label: 'Clusters',
      summary: 'The apps and clusters this repo tells a controller to apply.',
    };
  }
  if (kind === 'database') {
    return { label: 'Queries', summary: 'The query entry and the storage path behind it.' };
  }
  if (kind === 'editor') {
    return { label: 'Editor', summary: 'The buffers, commands, and UI a person types into.' };
  }
  if (kind === 'mod') {
    return { label: 'Hooks', summary: 'The game events and registries the mod attaches to.' };
  }
  if (kind === 'payments') {
    return {
      label: 'Checkout',
      summary: 'The payment, webhook, and ledger entries money moves through.',
    };
  }
  if (kind === 'identity') {
    return { label: 'Sign-in', summary: 'The login, token, and consent surfaces a client hits.' };
  }
  if (kind === 'industrial') {
    return { label: 'Controllers', summary: 'The PLC, SCADA, or fieldbus entry the plant uses.' };
  }
  if (kind === 'microservices') {
    return { label: 'Services', summary: 'The service entries and APIs other systems call.' };
  }
  if (kind === 'etl') {
    return { label: 'Extract', summary: 'The sources and jobs that start a pipeline run.' };
  }
  if (kind === 'queue') {
    return { label: 'Producers', summary: 'The publishers, queues, and consumers that move work.' };
  }
  if (kind === 'monorepo') {
    return {
      label: 'Entries',
      summary: 'The apps, commands, and package entries the workspace exposes.',
    };
  }
  return {
    label: 'Surface',
    summary: 'Where the outside world, a user, or another package first touches this project.',
  };
}

type Bucket = {
  id: string;
  label: string;
  kind: string;
  match: (file: AtlasFile) => boolean;
};

const SHARED_SHAPE: Bucket[] = [
  {
    id: 'checks',
    label: 'Tests',
    kind: 'tooling',
    match: (file) => file.role === 'test',
  },
  {
    id: 'docs',
    label: 'Docs',
    kind: 'other',
    match: (file) => file.role === 'doc',
  },
  {
    id: 'ship',
    label: 'Build and ship',
    kind: 'infra',
    match: (file) => file.role === 'ci' || file.role === 'config',
  },
];

function withShared(buckets: Bucket[]): Bucket[] {
  const ids = new Set(buckets.map((bucket) => bucket.id));
  return [...buckets, ...SHARED_SHAPE.filter((bucket) => !ids.has(bucket.id))];
}

function shapeBuckets(kind: AtlasProjectKind): Bucket[] {
  if (kind === 'game') {
    return withShared([
      {
        id: 'scenes',
        label: 'Scenes',
        kind: 'ui',
        match: (file) =>
          /\.(tscn|unity|umap)$/i.test(file.path) || /(^|\/)scenes\//i.test(file.path),
      },
      {
        id: 'scripts',
        label: 'Gameplay scripts',
        kind: 'service',
        match: (file) => file.ext === '.gd' || /(^|\/)(scripts|gameplay)\//i.test(file.path),
      },
      {
        id: 'assets',
        label: 'Assets',
        kind: 'other',
        match: (file) => file.role === 'asset',
      },
      {
        id: 'engine',
        label: 'Engine and config',
        kind: 'tooling',
        match: (file) =>
          file.role === 'config' || /(^|\/)(project\.godot|ProjectSettings)\b/.test(file.path),
      },
    ]);
  }
  if (kind === 'data') {
    return withShared([
      {
        id: 'sources',
        label: 'Sources and notebooks',
        kind: 'data',
        match: (file) =>
          file.ext === '.ipynb' || /(^|\/)(sources|ingest|raw|notebooks)\//i.test(file.path),
      },
      {
        id: 'transforms',
        label: 'Transforms',
        kind: 'service',
        match: (file) =>
          /(^|\/)(models|transforms|dbt|pipelines|jobs)\//i.test(file.path) || file.ext === '.sql',
      },
      {
        id: 'schemas',
        label: 'Schemas',
        kind: 'data',
        match: (file) => file.role === 'schema',
      },
      {
        id: 'outputs',
        label: 'Outputs',
        kind: 'infra',
        match: (file) => /(^|\/)(outputs|exports|warehouse)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'infra') {
    return withShared([
      {
        id: 'modules',
        label: 'Modules',
        kind: 'infra',
        match: (file) => /(^|\/)modules\//i.test(file.path) || file.ext === '.tf',
      },
      {
        id: 'envs',
        label: 'Environments',
        kind: 'tooling',
        match: (file) => /(^|\/)(envs|environments|overlays)\//i.test(file.path),
      },
      {
        id: 'pipelines',
        label: 'Pipelines',
        kind: 'infra',
        match: (file) => file.role === 'ci',
      },
    ]);
  }
  if (kind === 'library') {
    return withShared([
      {
        id: 'public',
        label: 'Public entry',
        kind: 'api',
        match: (file) =>
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) || file.path === 'src/lib.rs',
      },
      {
        id: 'internals',
        label: 'Internals',
        kind: 'service',
        match: (file) =>
          file.role === 'lib' || file.role === 'schema' || file.path.startsWith('src/'),
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|demo|samples)\//i.test(file.path),
      },
      {
        id: 'tests',
        label: 'Tests',
        kind: 'tooling',
        match: (file) => file.role === 'test',
      },
      {
        id: 'docs',
        label: 'Docs',
        kind: 'other',
        match: (file) => file.role === 'doc',
      },
    ]);
  }
  if (kind === 'mobile') {
    return withShared([
      {
        id: 'screens',
        label: 'Screens',
        kind: 'ui',
        match: (file) =>
          file.role === 'route' ||
          ['ui', 'component', 'layout'].includes(file.role) ||
          /(^|\/)(screens|pages|views)\//i.test(file.path),
      },
      {
        id: 'navigation',
        label: 'Navigation',
        kind: 'ui',
        match: (file) => /(^|\/)(navigation|router|routes)\//i.test(file.path),
      },
      {
        id: 'services',
        label: 'Services',
        kind: 'service',
        match: (file) => ['api', 'lib', 'script'].includes(file.role),
      },
      {
        id: 'native',
        label: 'Native shell',
        kind: 'tooling',
        match: (file) => /(^|\/)(android|ios|macos|windows)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'desktop') {
    return withShared([
      {
        id: 'windows',
        label: 'Windows and UI',
        kind: 'ui',
        match: (file) =>
          ['route', 'ui', 'component', 'layout', 'style'].includes(file.role) ||
          /(^|\/)(renderer|windows)\//i.test(file.path),
      },
      {
        id: 'shell',
        label: 'Desktop shell',
        kind: 'tooling',
        match: (file) =>
          /(^|\/)(main|src-tauri|electron)\//i.test(file.path) ||
          /^(main|preload)\./i.test(file.name),
      },
      {
        id: 'services',
        label: 'Services',
        kind: 'service',
        match: (file) => ['api', 'lib', 'script'].includes(file.role),
      },
    ]);
  }
  if (kind === 'cli') {
    return withShared([
      {
        id: 'commands',
        label: 'Commands',
        kind: 'tooling',
        match: (file) =>
          /(^|\/)(cmd|bin|cli)\//.test(file.path) || /^(main|cli|index)\./.test(file.name),
      },
      {
        id: 'core',
        label: 'Core',
        kind: 'service',
        match: (file) => ['lib', 'api', 'script', 'schema'].includes(file.role),
      },
    ]);
  }
  if (kind === 'docs') {
    return withShared([
      {
        id: 'guides',
        label: 'Guides and reference',
        kind: 'other',
        match: (file) => file.role === 'doc' || file.role === 'content',
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|samples|snippets)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'monorepo') {
    return withShared([
      {
        id: 'apps',
        label: 'Apps',
        kind: 'ui',
        match: (file) => file.path.startsWith('apps/'),
      },
      {
        id: 'packages',
        label: 'Packages',
        kind: 'service',
        match: (file) => /^(packages|libs|crates)\//.test(file.path),
      },
      {
        id: 'services',
        label: 'Services',
        kind: 'api',
        match: (file) => file.path.startsWith('services/'),
      },
    ]);
  }
  if (kind === 'extension') {
    return withShared([
      {
        id: 'manifest',
        label: 'Manifest',
        kind: 'api',
        match: (file) => /(^|\/)manifest\.json$/.test(file.path),
      },
      {
        id: 'background',
        label: 'Background',
        kind: 'service',
        match: (file) => /(^|\/)(background|service[-_]?worker)\./i.test(file.path),
      },
      {
        id: 'content',
        label: 'Content scripts',
        kind: 'ui',
        match: (file) => /(^|\/)content\./i.test(file.path),
      },
      {
        id: 'popup',
        label: 'Popup and options',
        kind: 'ui',
        match: (file) => /(^|\/)(popup|options)\./i.test(file.path),
      },
    ]);
  }
  if (kind === 'plugin') {
    return withShared([
      {
        id: 'activation',
        label: 'Activation',
        kind: 'api',
        match: (file) =>
          /(^|\/)(extension|plugin|activate)\./i.test(file.name) || file.name === 'functions.php',
      },
      {
        id: 'commands',
        label: 'Commands and hooks',
        kind: 'service',
        match: (file) => ['lib', 'script', 'api'].includes(file.role),
      },
      {
        id: 'ui',
        label: 'UI',
        kind: 'ui',
        match: (file) => ['ui', 'component', 'style', 'route'].includes(file.role),
      },
    ]);
  }
  if (kind === 'embedded') {
    return withShared([
      {
        id: 'firmware',
        label: 'Firmware',
        kind: 'service',
        match: (file) => file.ext === '.ino' || /^(main|setup)\./i.test(file.name),
      },
      {
        id: 'drivers',
        label: 'Drivers and logic',
        kind: 'service',
        match: (file) =>
          ['lib', 'script'].includes(file.role) || file.ext === '.c' || file.ext === '.cpp',
      },
      {
        id: 'board',
        label: 'Board config',
        kind: 'tooling',
        match: (file) => /(^|\/)(platformio\.ini|sdkconfig|Kconfig)$/.test(file.path),
      },
    ]);
  }
  if (kind === 'ml') {
    return withShared([
      {
        id: 'data',
        label: 'Data',
        kind: 'data',
        match: (file) =>
          file.role === 'data' ||
          file.ext === '.ipynb' ||
          /(^|\/)(data|datasets)\//i.test(file.path),
      },
      {
        id: 'train',
        label: 'Training',
        kind: 'service',
        match: (file) =>
          /(^|\/)(train|finetune|fit)[-_.]/i.test(file.name) || /(^|\/)train\//i.test(file.path),
      },
      {
        id: 'eval',
        label: 'Evaluation',
        kind: 'tooling',
        match: (file) => /(eval|metric|benchmark)/i.test(file.path),
      },
      {
        id: 'models',
        label: 'Models',
        kind: 'api',
        match: (file) =>
          /(^|\/)(models|checkpoints|weights)\//i.test(file.path) ||
          ['.pt', '.pth', '.onnx', '.safetensors'].includes(file.ext),
      },
    ]);
  }
  if (kind === 'science') {
    return withShared([
      {
        id: 'analysis',
        label: 'Analysis',
        kind: 'service',
        match: (file) => ['.r', '.jl', '.m', '.f90', '.py', '.ipynb'].includes(file.ext),
      },
      {
        id: 'data',
        label: 'Data',
        kind: 'data',
        match: (file) => file.role === 'data' || /(^|\/)data\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'robotics') {
    return withShared([
      {
        id: 'description',
        label: 'Robot description',
        kind: 'data',
        match: (file) => /\.(urdf|xacro)$/i.test(file.path) || /(^|\/)urdf\//i.test(file.path),
      },
      {
        id: 'launch',
        label: 'Launch',
        kind: 'ui',
        match: (file) => /(^|\/)launch\//i.test(file.path) || /\.launch\./i.test(file.path),
      },
      {
        id: 'nodes',
        label: 'Nodes and control',
        kind: 'service',
        match: (file) => ['lib', 'script', 'api'].includes(file.role),
      },
    ]);
  }
  if (kind === 'hardware') {
    return withShared([
      {
        id: 'rtl',
        label: 'RTL',
        kind: 'service',
        match: (file) => ['.v', '.sv', '.vh', '.vhd', '.vhdl'].includes(file.ext),
      },
      {
        id: 'constraints',
        label: 'Constraints',
        kind: 'tooling',
        match: (file) => ['.xdc', '.sdc', '.qsf'].includes(file.ext),
      },
      {
        id: 'bench',
        label: 'Testbenches',
        kind: 'api',
        match: (file) => /(tb|testbench|sim)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'commerce') {
    return withShared([
      {
        id: 'storefront',
        label: 'Storefront',
        kind: 'ui',
        match: (file) =>
          file.ext === '.liquid' || ['route', 'component', 'ui', 'layout'].includes(file.role),
      },
      {
        id: 'catalog',
        label: 'Catalog and checkout',
        kind: 'service',
        match: (file) => /(catalog|product|cart|checkout|order)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'serverless') {
    return withShared([
      {
        id: 'handlers',
        label: 'Handlers',
        kind: 'api',
        match: (file) =>
          file.role === 'api' || /(^|\/)(functions|lambda|handlers)\//i.test(file.path),
      },
      {
        id: 'shared',
        label: 'Shared code',
        kind: 'service',
        match: (file) => file.role === 'lib',
      },
    ]);
  }
  if (kind === 'streaming') {
    return withShared([
      {
        id: 'producers',
        label: 'Producers',
        kind: 'ui',
        match: (file) => /producer|publish/i.test(file.path),
      },
      {
        id: 'consumers',
        label: 'Consumers',
        kind: 'api',
        match: (file) => /consumer|subscribe|worker/i.test(file.path),
      },
      {
        id: 'transforms',
        label: 'Transforms',
        kind: 'service',
        match: (file) => ['lib', 'script', 'data'].includes(file.role),
      },
    ]);
  }
  if (kind === 'kernel') {
    return withShared([
      {
        id: 'boot',
        label: 'Boot',
        kind: 'ui',
        match: (file) => /(^|\/)(boot|arch)\//i.test(file.path),
      },
      {
        id: 'drivers',
        label: 'Drivers',
        kind: 'service',
        match: (file) => /(^|\/)drivers\//i.test(file.path),
      },
      {
        id: 'core',
        label: 'Core subsystems',
        kind: 'data',
        match: (file) => /(^|\/)(kernel|mm|fs|net)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'compiler') {
    return withShared([
      {
        id: 'front',
        label: 'Lexer and parser',
        kind: 'ui',
        match: (file) =>
          /(lex|parse|grammar)/i.test(file.path) || ['.g4', '.y', '.l'].includes(file.ext),
      },
      {
        id: 'middle',
        label: 'Analysis',
        kind: 'service',
        match: (file) => /(sema|type|check|ir|opt)/i.test(file.path),
      },
      {
        id: 'back',
        label: 'Codegen',
        kind: 'api',
        match: (file) => /(codegen|emit|backend|llvm)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'automation') {
    return withShared([
      {
        id: 'workflows',
        label: 'Workflows',
        kind: 'infra',
        match: (file) => file.role === 'ci' || /(^|\/)\.github\/workflows\//.test(file.path),
      },
      {
        id: 'scripts',
        label: 'Scripts',
        kind: 'service',
        match: (file) => file.role === 'script',
      },
    ]);
  }
  if (kind === 'agent') {
    return withShared([
      {
        id: 'prompts',
        label: 'Prompts',
        kind: 'ui',
        match: (file) => /(^|\/)prompts?\//i.test(file.path) || /prompt/i.test(file.name),
      },
      {
        id: 'tools',
        label: 'Tools',
        kind: 'api',
        match: (file) => /(^|\/)tools\//i.test(file.path) || /tool/i.test(file.name),
      },
      {
        id: 'memory',
        label: 'Memory',
        kind: 'data',
        match: (file) => /(memory|rag|embed|retriev|vector)/i.test(file.path),
      },
      {
        id: 'loop',
        label: 'Agent loop',
        kind: 'service',
        match: (file) =>
          file.role === 'api' || file.role === 'lib' || /(agent|planner|orchestr)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'realtime') {
    return withShared([
      {
        id: 'sockets',
        label: 'Sockets',
        kind: 'ui',
        match: (file) => /(socket|channel|realtime|webrtc|presence)/i.test(file.path),
      },
      {
        id: 'handlers',
        label: 'Handlers',
        kind: 'api',
        match: (file) => file.role === 'api' || file.role === 'lib',
      },
    ]);
  }
  if (kind === 'media') {
    return withShared([
      {
        id: 'ingest',
        label: 'Ingest',
        kind: 'ui',
        match: (file) => /(ingest|upload|input|source)/i.test(file.path),
      },
      {
        id: 'process',
        label: 'Processing',
        kind: 'service',
        match: (file) => /(ffmpeg|transcode|encode|decode|filter|render)/i.test(file.path),
      },
      {
        id: 'output',
        label: 'Outputs',
        kind: 'data',
        match: (file) => file.role === 'asset' || file.role === 'data',
      },
    ]);
  }
  if (kind === 'wasm') {
    return withShared([
      {
        id: 'sources',
        label: 'Wasm sources',
        kind: 'service',
        match: (file) => ['.rs', '.c', '.cpp', '.wat', '.wasm'].includes(file.ext),
      },
      {
        id: 'host',
        label: 'Host bindings',
        kind: 'api',
        match: (file) => ['.js', '.ts', '.mjs'].includes(file.ext),
      },
    ]);
  }
  if (kind === 'operator') {
    return withShared([
      {
        id: 'crds',
        label: 'CRDs',
        kind: 'data',
        match: (file) =>
          /(crd|api\/v)/i.test(file.path) || file.ext === '.yaml' || file.ext === '.yml',
      },
      {
        id: 'reconcilers',
        label: 'Reconcilers',
        kind: 'service',
        match: (file) => /reconcil|controller/i.test(file.path),
      },
    ]);
  }
  if (kind === 'simulation') {
    return withShared([
      {
        id: 'world',
        label: 'World',
        kind: 'data',
        match: (file) => /(world|scene|scenario|config)/i.test(file.path),
      },
      {
        id: 'physics',
        label: 'Physics',
        kind: 'service',
        match: (file) => /(physic|simulat|step|engine)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'analytics') {
    return withShared([
      {
        id: 'sources',
        label: 'Sources',
        kind: 'data',
        match: (file) => file.role === 'data' || file.role === 'schema',
      },
      {
        id: 'dashboards',
        label: 'Dashboards',
        kind: 'ui',
        match: (file) => /(dashboard|report|chart)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'search') {
    return withShared([
      {
        id: 'index',
        label: 'Indexing',
        kind: 'data',
        match: (file) => /(index|ingest|mapping)/i.test(file.path),
      },
      {
        id: 'query',
        label: 'Query',
        kind: 'api',
        match: (file) => /(query|search|rank)/i.test(file.path) || file.role === 'api',
      },
    ]);
  }
  if (kind === 'notebook') {
    return withShared([
      {
        id: 'notebooks',
        label: 'Notebooks',
        kind: 'data',
        match: (file) => file.ext === '.ipynb' || file.ext === '.qmd',
      },
      {
        id: 'data',
        label: 'Data',
        kind: 'data',
        match: (file) => file.role === 'data' || file.role === 'schema',
      },
      {
        id: 'scripts',
        label: 'Scripts',
        kind: 'service',
        match: (file) => file.role === 'lib' || file.role === 'script',
      },
    ]);
  }
  if (kind === 'design-system') {
    return withShared([
      {
        id: 'tokens',
        label: 'Tokens',
        kind: 'data',
        match: (file) => file.role === 'tokens' || /(^|\/)tokens\//i.test(file.path),
      },
      {
        id: 'components',
        label: 'Components',
        kind: 'ui',
        match: (file) =>
          ['component', 'ui', 'style'].includes(file.role) ||
          /\.stories\.[cm]?[jt]sx?$/.test(file.path),
      },
      {
        id: 'docs',
        label: 'Docs',
        kind: 'other',
        match: (file) => file.role === 'doc' || file.role === 'route',
      },
    ]);
  }
  if (kind === 'sdk' || kind === 'protocol') {
    return withShared([
      {
        id: 'spec',
        label: kind === 'sdk' ? 'Client' : 'Spec',
        kind: 'api',
        match: (file) =>
          /(openapi|swagger|\.proto$|sdk|client)/i.test(file.path) ||
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path),
      },
      {
        id: 'generated',
        label: 'Generated',
        kind: 'tooling',
        match: (file) => /(generated|codegen)/i.test(file.path),
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|samples?)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'iot' || kind === 'home') {
    return withShared([
      {
        id: 'devices',
        label: 'Devices',
        kind: 'infra',
        match: (file) => /(device|sensor|mqtt|custom_components)/i.test(file.path),
      },
      {
        id: 'logic',
        label: kind === 'home' ? 'Automations' : 'Gateway',
        kind: 'service',
        match: (file) => /(automat|script|gateway|handler)/i.test(file.path) || file.role === 'lib',
      },
    ]);
  }
  if (kind === 'graphics' || kind === 'audio') {
    return withShared([
      {
        id: 'core',
        label: kind === 'graphics' ? 'Scenes and shaders' : 'Processing',
        kind: 'service',
        match: (file) =>
          kind === 'graphics'
            ? /(scene|shader|render|mesh)/i.test(file.path) ||
              ['.glsl', '.frag', '.vert', '.wgsl'].includes(file.ext)
            : /(audio|dsp|synth|plugin|vst)/i.test(file.path),
      },
      {
        id: 'assets',
        label: 'Assets',
        kind: 'other',
        match: (file) => file.role === 'asset',
      },
    ]);
  }
  if (kind === 'pcb' || kind === 'cad') {
    return withShared([
      {
        id: 'design',
        label: kind === 'pcb' ? 'Board files' : 'Models',
        kind: 'data',
        match: (file) =>
          kind === 'pcb'
            ? /\.(kicad_pcb|kicad_sch|kicad_pro|brd|sch)$/i.test(file.path)
            : /\.(scad|fcstd|step|stp|iges)$/i.test(file.path),
      },
    ]);
  }
  if (kind === 'action') {
    return withShared([
      {
        id: 'action',
        label: 'Action',
        kind: 'api',
        match: (file) => file.name === 'action.yml' || file.name === 'action.yaml',
      },
      {
        id: 'entry',
        label: 'Entry',
        kind: 'service',
        match: (file) => file.role === 'script' || file.role === 'lib' || file.role === 'api',
      },
    ]);
  }
  if (kind === 'proxy') {
    return withShared([
      {
        id: 'routes',
        label: 'Routes',
        kind: 'infra',
        match: (file) => /(nginx|caddy|envoy|haproxy|proxy|route)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'observability') {
    return withShared([
      {
        id: 'dashboards',
        label: 'Dashboards',
        kind: 'ui',
        match: (file) => /(dashboard|grafana)/i.test(file.path),
      },
      {
        id: 'alerts',
        label: 'Alerts',
        kind: 'risk',
        match: (file) => /(alert|rule|prometheus)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'nix') {
    return withShared([
      {
        id: 'flake',
        label: 'Flake',
        kind: 'infra',
        match: (file) => file.ext === '.nix' || file.name === 'flake.lock',
      },
    ]);
  }
  if (kind === 'workflow') {
    return withShared([
      {
        id: 'dags',
        label: 'DAGs and workflows',
        kind: 'infra',
        match: (file) => /(^|\/)(dags|workflows)\//i.test(file.path) || file.role === 'ci',
      },
      {
        id: 'tasks',
        label: 'Tasks',
        kind: 'service',
        match: (file) => /(task|job|activity|operator)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'devtools') {
    return withShared([
      {
        id: 'cli',
        label: 'Commands',
        kind: 'tooling',
        match: (file) => file.role === 'script' || /(^|\/)(cmd|bin|cli)\//.test(file.path),
      },
      {
        id: 'analysis',
        label: 'Analysis',
        kind: 'service',
        match: (file) => /(lint|format|parse|check|lsp|language)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'static-site' || kind === 'book' || kind === 'course') {
    return withShared([
      {
        id: 'content',
        label: kind === 'course' ? 'Lessons' : 'Content',
        kind: 'ui',
        match: (file) =>
          file.role === 'content' ||
          file.role === 'doc' ||
          /(^|\/)(content|chapters|lessons|exercises)\//i.test(file.path),
      },
      {
        id: 'layouts',
        label: 'Layouts',
        kind: 'service',
        match: (file) => /(^|\/)(layouts|themes|templates)\//i.test(file.path),
      },
    ]);
  }
  if (kind === 'gis' || kind === 'bio' || kind === 'dataset') {
    return withShared([
      {
        id: 'sources',
        label: 'Sources',
        kind: 'data',
        match: (file) =>
          file.role === 'data' ||
          ['.geojson', '.csv', '.parquet', '.fastq'].includes(file.ext) ||
          /(^|\/)(data|samples|layers)\//i.test(file.path),
      },
      {
        id: 'steps',
        label: 'Steps',
        kind: 'service',
        match: (file) =>
          file.role === 'script' || file.role === 'lib' || /\.(nf|smk)$/i.test(file.path),
      },
    ]);
  }
  if (kind === 'mlops') {
    return withShared([
      {
        id: 'serve',
        label: 'Serving',
        kind: 'api',
        match: (file) => /(serve|endpoint|bentoml|kserve)/i.test(file.path),
      },
      {
        id: 'track',
        label: 'Tracking',
        kind: 'data',
        match: (file) => /(mlflow|experiment|eval|metric)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'mcp') {
    return withShared([
      {
        id: 'tools',
        label: 'Tools',
        kind: 'api',
        match: (file) => /(tool|resource|prompt|mcp)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'gitops') {
    return withShared([
      {
        id: 'clusters',
        label: 'Clusters',
        kind: 'infra',
        match: (file) => /(cluster|argocd|flux|app)/i.test(file.path) || file.ext === '.yaml',
      },
    ]);
  }
  if (kind === 'database') {
    return withShared([
      {
        id: 'query',
        label: 'Query',
        kind: 'api',
        match: (file) => /(parser|planner|executor|sql)/i.test(file.path),
      },
      {
        id: 'storage',
        label: 'Storage',
        kind: 'data',
        match: (file) => /(storage|btree|wal|page)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'editor') {
    return withShared([
      {
        id: 'buffer',
        label: 'Buffers',
        kind: 'data',
        match: (file) => /(buffer|document|text)/i.test(file.path),
      },
      {
        id: 'commands',
        label: 'Commands',
        kind: 'tooling',
        match: (file) => /(command|keymap|action)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'mod') {
    return withShared([
      {
        id: 'hooks',
        label: 'Hooks',
        kind: 'api',
        match: (file) => /(hook|event|registry|init)/i.test(file.path),
      },
      {
        id: 'content',
        label: 'Content',
        kind: 'other',
        match: (file) => file.role === 'asset' || /(assets|data|textures)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'payments') {
    return withShared([
      {
        id: 'checkout',
        label: 'Checkout',
        kind: 'ui',
        match: (file) => /(checkout|payment|stripe|webhook)/i.test(file.path),
      },
      {
        id: 'ledger',
        label: 'Ledger',
        kind: 'data',
        match: (file) => /(ledger|invoice|reconcil)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'identity') {
    return withShared([
      {
        id: 'signin',
        label: 'Sign-in',
        kind: 'ui',
        match: (file) => /(login|signin|oauth|oidc|consent)/i.test(file.path),
      },
      {
        id: 'tokens',
        label: 'Tokens',
        kind: 'risk',
        match: (file) => /(token|session|jwks|jwt)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'industrial') {
    return withShared([
      {
        id: 'controllers',
        label: 'Controllers',
        kind: 'infra',
        match: (file) => /(plc|controller|ladder|scl)/i.test(file.path),
      },
      {
        id: 'hmi',
        label: 'HMI',
        kind: 'ui',
        match: (file) => /(hmi|scada|panel)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'microservices') {
    return withShared([
      {
        id: 'services',
        label: 'Services',
        kind: 'api',
        match: (file) => /^services\//.test(file.path) || file.role === 'api',
      },
      {
        id: 'shared',
        label: 'Shared libraries',
        kind: 'service',
        match: (file) => /^(packages|libs|shared)\//.test(file.path),
      },
    ]);
  }
  if (kind === 'etl') {
    return withShared([
      {
        id: 'extract',
        label: 'Extract',
        kind: 'data',
        match: (file) => /(extract|ingest|source)/i.test(file.path) || file.role === 'data',
      },
      {
        id: 'transform',
        label: 'Transform',
        kind: 'service',
        match: (file) => /(transform|clean|normalize)/i.test(file.path),
      },
      {
        id: 'load',
        label: 'Load',
        kind: 'infra',
        match: (file) => /(load|sink|warehouse)/i.test(file.path),
      },
    ]);
  }
  if (kind === 'queue') {
    return withShared([
      {
        id: 'producers',
        label: 'Producers',
        kind: 'api',
        match: (file) => /(producer|publisher|enqueue)/i.test(file.path),
      },
      {
        id: 'consumers',
        label: 'Consumers',
        kind: 'service',
        match: (file) => /(consumer|worker|handler|job)/i.test(file.path),
      },
    ]);
  }
  return [
    {
      id: 'interface',
      label: kind === 'api' ? 'Callers and UI' : 'Interface',
      kind: 'ui',
      match: (file) =>
        ['route', 'layout', 'template', 'section', 'block', 'ui', 'component', 'style'].includes(
          file.role,
        ),
    },
    {
      id: 'services',
      label: 'Services and logic',
      kind: 'service',
      match: (file) => ['api', 'lib', 'script'].includes(file.role),
    },
    {
      id: 'data',
      label: 'Data and content',
      kind: 'data',
      match: (file) => ['schema', 'data', 'content'].includes(file.role),
    },
    {
      id: 'checks',
      label: 'Tests',
      kind: 'tooling',
      match: (file) => file.role === 'test',
    },
    {
      id: 'docs',
      label: 'Docs',
      kind: 'other',
      match: (file) => file.role === 'doc',
    },
    {
      id: 'ship',
      label: 'Build and ship',
      kind: 'infra',
      match: (file) => file.role === 'ci' || file.role === 'config',
    },
  ];
}

function shapePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const kind = profile.kind;
  const buckets = shapeBuckets(kind);
  const grouped = takeBuckets(files, buckets);
  const rest = files.filter((file) => !grouped.groupOf.has(file.path));
  if (rest.length > 0) {
    for (const file of rest) grouped.groupOf.set(file.path, 'other');
    grouped.nodes.push(
      node(
        'other',
        'Other files',
        'other',
        rest.map((file) => file.path),
        `${rest.length} file${rest.length === 1 ? '' : 's'} outside the main groups`,
        rest.reduce((sum, file) => sum + Math.max(file.lines, 1), 0),
      ),
    );
  }
  const { nodes, groupOf } = grouped;
  const copy = shapeCopy(kind);
  return perspective(
    'shape',
    copy.label,
    copy.summary,
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function systemsPerspective(systems: AtlasSystemMap): AtlasPerspective {
  return perspective(
    'systems',
    'Systems',
    'Folders grouped into the parts of the project, and the imports between them.',
    systems.nodes.map((system) =>
      node(
        system.id,
        system.label,
        system.kind,
        system.files,
        `${system.files.length} files · ${system.totalLines.toLocaleString()} lines`,
        Math.max(system.totalLines, system.files.length),
      ),
    ),
    systems.edges.map((edge) => ({ from: edge.from, to: edge.to, count: edge.count })),
  );
}

function surfacePerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const kind = profile.kind;
  const buckets: Array<{
    id: string;
    label: string;
    kind: string;
    match: (file: AtlasFile) => boolean;
  }> = [];

  if (kind === 'library') {
    buckets.push(
      {
        id: 'public',
        label: 'Package entry',
        kind: 'api',
        match: (file) =>
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) ||
          file.path === 'src/lib.rs' ||
          file.dependents.length >= 4,
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|demo|samples)\//i.test(file.path),
      },
    );
  } else if (kind === 'cli') {
    buckets.push({
      id: 'commands',
      label: 'Commands',
      kind: 'tooling',
      match: (file) =>
        /(^|\/)(cmd|bin|cli)\//.test(file.path) || /^(main|cli|index)\./.test(file.name),
    });
  } else if (kind === 'game') {
    buckets.push(
      {
        id: 'scenes',
        label: 'Scenes',
        kind: 'ui',
        match: (file) => /\.(tscn|unity)$/i.test(file.path) || /(^|\/)scenes\//i.test(file.path),
      },
      {
        id: 'loop',
        label: 'Game loop',
        kind: 'service',
        match: (file) => /^(main|game)\./i.test(file.name) || file.ext === '.gd',
      },
    );
  } else if (kind === 'data') {
    buckets.push(
      {
        id: 'inputs',
        label: 'Inputs',
        kind: 'data',
        match: (file) =>
          file.ext === '.ipynb' || /(^|\/)(sources|ingest|raw|notebooks)\//i.test(file.path),
      },
      {
        id: 'outputs',
        label: 'Outputs',
        kind: 'infra',
        match: (file) => /(^|\/)(outputs|exports|warehouse)\//i.test(file.path),
      },
    );
  } else if (kind === 'infra') {
    buckets.push(
      {
        id: 'roots',
        label: 'Root modules',
        kind: 'infra',
        match: (file) => file.ext === '.tf' && !file.path.includes('/modules/'),
      },
      {
        id: 'envs',
        label: 'Environments',
        kind: 'tooling',
        match: (file) => /(^|\/)(envs|environments)\//i.test(file.path),
      },
    );
  } else if (kind === 'extension' || kind === 'plugin') {
    buckets.push({
      id: 'host',
      label: 'Host hooks',
      kind: 'api',
      match: (file) =>
        /(^|\/)(manifest\.json|background|content|popup|plugin)/i.test(file.path) ||
        file.name === 'functions.php',
    });
  } else if (kind === 'embedded') {
    buckets.push(
      {
        id: 'boot',
        label: 'Boot and firmware',
        kind: 'service',
        match: (file) => file.ext === '.ino' || /^(main|setup)\./i.test(file.name),
      },
      {
        id: 'board',
        label: 'Board config',
        kind: 'tooling',
        match: (file) => /(^|\/)(platformio\.ini|sdkconfig)$/.test(file.path),
      },
    );
  } else if (kind === 'mobile' || kind === 'desktop') {
    buckets.push({
      id: 'screens',
      label: kind === 'mobile' ? 'Screens' : 'Windows',
      kind: 'ui',
      match: (file) =>
        file.role === 'route' ||
        ['ui', 'component', 'layout'].includes(file.role) ||
        /(^|\/)(screens|pages|views|windows)\//i.test(file.path),
    });
  } else if (kind === 'docs') {
    buckets.push(
      {
        id: 'pages',
        label: 'Reader pages',
        kind: 'other',
        match: (file) => file.role === 'doc' || file.role === 'content' || file.role === 'route',
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|samples|snippets)\//i.test(file.path),
      },
    );
  } else if (kind === 'monorepo') {
    buckets.push({
      id: 'apps',
      label: 'App entries',
      kind: 'ui',
      match: (file) =>
        file.path.startsWith('apps/') &&
        (file.role === 'route' || /^(main|index|app)\./i.test(file.name)),
    });
  } else if (kind === 'bot') {
    buckets.push({
      id: 'commands',
      label: 'Commands and events',
      kind: 'api',
      match: (file) =>
        /(^|\/)(commands?|events?|handlers?)\//i.test(file.path) ||
        /^(bot|index|main)\./i.test(file.name),
    });
  } else if (kind === 'chain') {
    buckets.push({
      id: 'contracts',
      label: 'Contracts',
      kind: 'api',
      match: (file) => file.ext === '.sol' || file.ext === '.vy',
    });
  } else if (kind === 'cms') {
    buckets.push({
      id: 'templates',
      label: 'Templates',
      kind: 'ui',
      match: (file) =>
        file.role === 'route' ||
        file.name === 'functions.php' ||
        /(^|\/)(templates?|theme)\//i.test(file.path),
    });
  } else if (kind === 'ml' || kind === 'science') {
    buckets.push({
      id: 'inputs',
      label: kind === 'ml' ? 'Training entry' : 'Analysis entry',
      kind: 'data',
      match: (file) =>
        file.ext === '.ipynb' || /(^|\/)(train|analyze|analysis|main)[-_.]/i.test(file.name),
    });
  } else if (kind === 'robotics') {
    buckets.push({
      id: 'launch',
      label: 'Launch files',
      kind: 'ui',
      match: (file) => /(^|\/)launch\//i.test(file.path) || /\.launch\./i.test(file.path),
    });
  } else if (kind === 'hardware') {
    buckets.push({
      id: 'top',
      label: 'Top modules',
      kind: 'api',
      match: (file) => ['.v', '.sv', '.vhd', '.vhdl'].includes(file.ext),
    });
  } else if (kind === 'commerce') {
    buckets.push({
      id: 'storefront',
      label: 'Storefront',
      kind: 'ui',
      match: (file) => file.ext === '.liquid' || file.role === 'route',
    });
  } else if (kind === 'serverless') {
    buckets.push({
      id: 'handlers',
      label: 'Handlers',
      kind: 'api',
      match: (file) =>
        file.role === 'api' || /(^|\/)(functions|lambda|handlers)\//i.test(file.path),
    });
  } else if (kind === 'streaming') {
    buckets.push({
      id: 'streams',
      label: 'Producers and consumers',
      kind: 'api',
      match: (file) => /(producer|consumer|stream)/i.test(file.path),
    });
  } else if (kind === 'kernel') {
    buckets.push({
      id: 'boot',
      label: 'Boot',
      kind: 'ui',
      match: (file) => /(^|\/)(boot|init)\//i.test(file.path) || /^(start|boot)\./i.test(file.name),
    });
  } else if (kind === 'compiler') {
    buckets.push({
      id: 'front',
      label: 'Front end',
      kind: 'ui',
      match: (file) => /(lex|parse|grammar|driver)/i.test(file.path),
    });
  } else if (kind === 'automation') {
    buckets.push({
      id: 'workflows',
      label: 'Workflows',
      kind: 'infra',
      match: (file) => file.role === 'ci' || /(^|\/)\.github\/workflows\//.test(file.path),
    });
  } else if (kind === 'agent') {
    buckets.push({
      id: 'turns',
      label: 'Turns and tools',
      kind: 'api',
      match: (file) => file.role === 'api' || /(agent|prompt|tool|chat)/i.test(file.path),
    });
  } else if (kind === 'realtime') {
    buckets.push({
      id: 'sockets',
      label: 'Sockets',
      kind: 'ui',
      match: (file) => /(socket|channel|realtime|webrtc)/i.test(file.path),
    });
  } else if (kind === 'media') {
    buckets.push({
      id: 'ingest',
      label: 'Ingest',
      kind: 'ui',
      match: (file) => /(ingest|upload|ffmpeg|transcode)/i.test(file.path),
    });
  } else if (kind === 'wasm') {
    buckets.push({
      id: 'exports',
      label: 'Exports',
      kind: 'api',
      match: (file) => file.dependents.length > 0 || ['.wasm', '.wat'].includes(file.ext),
    });
  } else if (kind === 'operator') {
    buckets.push({
      id: 'reconcile',
      label: 'Reconcile',
      kind: 'service',
      match: (file) => /reconcil|controller|crd/i.test(file.path),
    });
  } else if (kind === 'simulation') {
    buckets.push({
      id: 'scenarios',
      label: 'Scenarios',
      kind: 'data',
      match: (file) => /(scenario|world|simulat)/i.test(file.path),
    });
  } else if (kind === 'analytics') {
    buckets.push({
      id: 'dashboards',
      label: 'Dashboards',
      kind: 'ui',
      match: (file) => /(dashboard|report|chart)/i.test(file.path),
    });
  } else if (kind === 'search') {
    buckets.push({
      id: 'queries',
      label: 'Queries',
      kind: 'api',
      match: (file) => /(query|search|index)/i.test(file.path) || file.role === 'api',
    });
  } else if (kind === 'notebook') {
    buckets.push({
      id: 'notebooks',
      label: 'Notebooks',
      kind: 'data',
      match: (file) => file.ext === '.ipynb' || file.ext === '.qmd',
    });
  } else if (kind === 'design-system') {
    buckets.push({
      id: 'components',
      label: 'Components',
      kind: 'ui',
      match: (file) =>
        ['component', 'ui'].includes(file.role) || /\.stories\.[cm]?[jt]sx?$/.test(file.path),
    });
  } else if (kind === 'sdk' || kind === 'protocol') {
    buckets.push({
      id: 'client',
      label: kind === 'sdk' ? 'Client' : 'Spec',
      kind: 'api',
      match: (file) =>
        /(sdk|client|openapi|swagger|\.proto$)/i.test(file.path) ||
        /^(src\/)?(index|lib)\.[^.]+$/.test(file.path),
    });
  } else if (kind === 'iot' || kind === 'home') {
    buckets.push({
      id: 'devices',
      label: 'Devices',
      kind: 'infra',
      match: (file) => /(device|mqtt|sensor|custom_components|automat)/i.test(file.path),
    });
  } else if (kind === 'action') {
    buckets.push({
      id: 'action',
      label: 'Action',
      kind: 'api',
      match: (file) => file.name === 'action.yml' || file.name === 'action.yaml',
    });
  } else if (kind === 'proxy') {
    buckets.push({
      id: 'listeners',
      label: 'Listeners',
      kind: 'infra',
      match: (file) => /(nginx|caddy|envoy|haproxy|listen|route)/i.test(file.path),
    });
  } else if (kind === 'observability') {
    buckets.push({
      id: 'dashboards',
      label: 'Dashboards',
      kind: 'ui',
      match: (file) => /(dashboard|alert|grafana)/i.test(file.path),
    });
  } else if (kind === 'workflow') {
    buckets.push({
      id: 'triggers',
      label: 'Triggers',
      kind: 'infra',
      match: (file) => /(dag|workflow|schedule|trigger)/i.test(file.path),
    });
  } else if (kind === 'mcp') {
    buckets.push({
      id: 'tools',
      label: 'Tools',
      kind: 'api',
      match: (file) => /(tool|resource|prompt|mcp)/i.test(file.path),
    });
  } else if (kind === 'payments' || kind === 'identity') {
    buckets.push({
      id: 'entry',
      label: kind === 'payments' ? 'Checkout' : 'Sign-in',
      kind: 'api',
      match: (file) =>
        file.role === 'api' || /(checkout|webhook|login|oauth|token)/i.test(file.path),
    });
  } else if (kind === 'static-site' || kind === 'book' || kind === 'course') {
    buckets.push({
      id: 'pages',
      label: kind === 'course' ? 'Lessons' : 'Pages',
      kind: 'ui',
      match: (file) =>
        file.role === 'doc' ||
        file.role === 'content' ||
        /(^|\/)(content|lessons|chapters)\//i.test(file.path),
    });
  } else if (kind === 'microservices') {
    buckets.push({
      id: 'services',
      label: 'Service entries',
      kind: 'api',
      match: (file) =>
        /^services\//.test(file.path) && (file.role === 'api' || file.role === 'script'),
    });
  } else if (kind === 'etl') {
    buckets.push({
      id: 'extract',
      label: 'Extract',
      kind: 'data',
      match: (file) => /(extract|ingest|source)/i.test(file.path) || file.role === 'data',
    });
  } else if (kind === 'queue') {
    buckets.push({
      id: 'producers',
      label: 'Producers',
      kind: 'api',
      match: (file) => /(producer|publisher|enqueue|queue)/i.test(file.path),
    });
  }

  buckets.push(
    {
      id: 'pages',
      label: kind === 'mobile' ? 'Screens' : 'Pages and screens',
      kind: 'ui',
      match: (file) => file.role === 'route',
    },
    { id: 'endpoints', label: 'Endpoints', kind: 'api', match: (file) => file.role === 'api' },
    {
      id: 'commands',
      label: 'Commands',
      kind: 'tooling',
      match: (file) =>
        file.role === 'script' &&
        (/(^|\/)(cmd|bin|cli|commands?)\//.test(file.path) ||
          /^(main|cli|index|bot)\./.test(file.name)),
    },
    {
      id: 'jobs',
      label: 'Jobs and workers',
      kind: 'service',
      match: (file) => /(^|\/)(jobs|workers|tasks|cron|consumers)\//i.test(file.path),
    },
    {
      id: 'public',
      label: 'Widely used modules',
      kind: 'service',
      match: (file) =>
        file.dependents.length >= 4 &&
        file.role !== 'test' &&
        file.role !== 'route' &&
        file.role !== 'api',
    },
  );

  const { nodes, groupOf } = takeBuckets(files, buckets);
  const copy = surfaceCopy(kind);
  return perspective(
    'surface',
    copy.label,
    copy.summary,
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} other code or people reach first`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function gravityPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  systems: AtlasSystemMap,
): AtlasPerspective {
  const systemOf = new Map<string, string>();
  for (const system of systems.nodes) {
    for (const path of system.files) systemOf.set(path, system.id);
  }
  const heavy = files
    .filter((file) => file.role !== 'test' && file.dependents.length >= 1)
    .sort((a, b) => b.dependents.length - a.dependents.length || b.lines - a.lines)
    .slice(0, 36);
  const groups = new Map<string, AtlasFile[]>();
  for (const file of heavy) {
    const key = systemOf.get(file.path) ?? (file.dir === '.' ? 'root' : file.dir.split('/')[0]!);
    const list = groups.get(key) ?? [];
    list.push(file);
    groups.set(key, list);
  }
  const nodes = [...groups.entries()]
    .sort(
      (a, b) =>
        b[1].reduce((sum, file) => sum + file.dependents.length, 0) -
        a[1].reduce((sum, file) => sum + file.dependents.length, 0),
    )
    .slice(0, 8)
    .map(([id, group]) => {
      const pull = group.reduce((sum, file) => sum + file.dependents.length, 0);
      const label = systems.nodes.find((system) => system.id === id)?.label ?? id;
      return node(
        id,
        label,
        'service',
        group.map((file) => file.path),
        `${pull} incoming imports across ${group.length} shared files`,
        pull,
      );
    });
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  return perspective(
    'gravity',
    'Gravity',
    'What the rest of the project leans on. A change here travels far.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function riskPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  hotspots: readonly AtlasHotspotCandidate[],
  safety: AtlasSafetyOverlay,
  cycles: readonly string[][],
): AtlasPerspective {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const nodes: AtlasPerspectiveNode[] = [];
  const groupOf = new Map<string, string>();

  const place = (id: string, label: string, kind: string, paths: string[], detail: string) => {
    const kept = paths.filter((path) => byPath.has(path) && !groupOf.has(path));
    if (kept.length === 0) return;
    for (const path of kept) groupOf.set(path, id);
    const ranked = [...kept].sort(
      (a, b) => (byPath.get(b)?.dependents.length ?? 0) - (byPath.get(a)?.dependents.length ?? 0),
    );
    nodes.push(
      node(
        id,
        label,
        kind,
        ranked,
        detail,
        ranked.reduce((sum, path) => sum + (byPath.get(path)?.dependents.length ?? 0) + 1, 0),
      ),
    );
  };

  place(
    'blast',
    'High blast radius',
    'risk',
    hotspots.filter((item) => item.dependents >= 8).map((item) => item.path),
    'Many files import these. A change here spreads.',
  );
  place(
    'large',
    'Large files',
    'risk',
    hotspots.filter((item) => item.lines >= 500).map((item) => item.path),
    'Long files are harder to review and easier to break.',
  );
  place(
    'cycles',
    'Import cycles',
    'risk',
    [...new Set(cycles.flat())],
    'These files import each other in a loop.',
  );
  place(
    'unguarded',
    'Entries without a guard import',
    'security',
    safety.unprotectedEntries,
    'No direct import of an auth, approval, or path-check file. Worth a look.',
  );
  place(
    'guards',
    'Guard files',
    'security',
    safety.guards.map((guard) => guard.path),
    'Auth, approval, path checks, and audit files, matched by name.',
  );

  return perspective(
    'risk',
    'Risk',
    'Where a change is expensive, and which entry files do not import a guard.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function dataPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const dataFiles = files.filter(
    (file) =>
      file.role === 'schema' ||
      file.role === 'data' ||
      file.ext === '.sql' ||
      file.ext === '.prisma' ||
      file.ext === '.graphql' ||
      file.ext === '.proto' ||
      file.ext === '.ipynb' ||
      /(^|\/)(migrations|models|repositories|notebooks|schemas)\//i.test(file.path),
  );
  const groups = new Map<string, string[]>();
  for (const file of dataFiles) {
    const key = file.dir === '.' ? 'root' : file.dir.split('/').slice(0, 2).join('/');
    const list = groups.get(key) ?? [];
    list.push(file.path);
    groups.set(key, list);
  }
  const nodes = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 16)
    .map(([id, paths]) =>
      node(
        id,
        id === 'root' ? 'Project root' : id,
        'data',
        paths,
        `${paths.length} schema or data files`,
      ),
    );
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);

  return perspective(
    'data',
    'Data',
    'Schemas, models, migrations, notebooks, and structured data the code depends on.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function proofPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  systems: AtlasSystemMap,
): AtlasPerspective {
  const tests = files.filter((file) => file.role === 'test');
  if (tests.length === 0 && systems.nodes.length === 0) {
    return perspective(
      'proof',
      'Proof',
      'Tests and the parts of the project they do not reach.',
      [],
      [],
    );
  }
  const testImports = new Set(tests.flatMap((file) => file.imports));
  const covered: string[] = [];
  const uncovered: string[] = [];
  for (const system of systems.nodes) {
    const hit = system.files.some(
      (path) =>
        testImports.has(path) ||
        tests.some((test) =>
          test.path.toLowerCase().includes(system.id.split('/').pop()!.toLowerCase()),
        ),
    );
    if (hit) covered.push(...system.files);
    else uncovered.push(...system.files);
  }
  const nodes: AtlasPerspectiveNode[] = [];
  if (tests.length > 0) {
    nodes.push(
      node(
        'tests',
        'Tests',
        'tooling',
        tests.map((file) => file.path),
        `${tests.length} test files. Coverage here is inferred from imports and names.`,
        tests.length,
      ),
    );
  }
  if (covered.length > 0) {
    nodes.push(
      node(
        'covered',
        'Parts tests touch',
        'service',
        [...new Set(covered)],
        'Systems a test imports or names.',
        covered.length,
      ),
    );
  }
  if (uncovered.length > 0) {
    nodes.push(
      node(
        'uncovered',
        'Parts with no test signal',
        'risk',
        [...new Set(uncovered)],
        'No test import or matching test name. Worth adding a check.',
        uncovered.length,
      ),
    );
  }
  const groupOf = new Map<string, string>();
  for (const item of nodes)
    for (const path of item.files) if (!groupOf.has(path)) groupOf.set(path, item.id);
  return perspective(
    'proof',
    'Proof',
    'Where tests exist, and which parts of the project they do not obviously reach.',
    nodes,
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function shipPerspective(
  files: readonly AtlasFile[],
  deploymentFiles: readonly string[],
  targets: ReadonlyArray<{ id: string; name: string; files: string[] }>,
): AtlasPerspective {
  const nodes: AtlasPerspectiveNode[] = [];
  const used = new Set<string>();
  const index = new Map(files.map((f) => [f.path, f]));
  const references: Array<{from:string; to:string}> = [];
  for (const target of targets) {
    const kept = target.files.filter((path) => index.has(path));
    if (kept.length === 0) continue;
    for (const path of kept) {
      used.add(path);
      for (const step of index.get(path)?.observations ?? []) {
        if (step.reference && step.path) references.push({from:path, to:step.path});
      }
    }
    if (target.id === 'docker') {
      const plans = kept.filter((p) => index.get(p)?.deliveryRole === 'compose');
      const recipes = kept.filter((p) => index.get(p)?.deliveryRole !== 'compose');
      if (plans.length) nodes.push(node('compose', 'Compose', 'infra', plans, 'Which services run together and how they communicate.'));
      if (recipes.length) nodes.push(node('docker', 'Docker', 'infra', recipes, 'Instructions for packaging the app.'));
      continue;
    }
    nodes.push(
      node(
        target.id,
        target.name,
        'infra',
        kept,
        index.get(kept[0]!)!.summary,
        kept.length,
      ),
    );
  }
  const deploy = deploymentFiles.filter((path) => !used.has(path));
  if (deploy.length > 0) {
    nodes.push(
      node(
        'deploy',
        'Deploy files',
        'infra',
        deploy,
        'Files a host, container, or pipeline reads.',
        deploy.length,
      ),
    );
  }
  const ci = files
    .filter((file) => file.role === 'ci' && !used.has(file.path))
    .map((file) => file.path);
  if (ci.length > 0) {
    nodes.push(
      node(
        'ci',
        'CI and hosting',
        'infra',
        ci,
        `${ci.length} automation or deploy files`,
        ci.length,
      ),
    );
  }
  const configs = files
    .filter((file) => file.role === 'config' && !used.has(file.path))
    .map((file) => file.path);
  if (configs.length > 0) {
    nodes.push(
      node(
        'config',
        'Project config',
        'tooling',
        configs.slice(0, 24),
        'Settings the build and tools read.',
        configs.length,
      ),
    );
  }
  const groups = new Map(nodes.flatMap((item) => item.files.map((path) => [path, item.id] as const)));
  return perspective(
    'ship',
    'Ship',
    'How this project is built, checked, and handed to a host.',
    nodes,
    groupEdges(references, (path) => groups.get(path)),
  );
}

function journeyCopy(kind: AtlasProjectKind): { label: string; summary: string } {
  if (EXTRA_JOURNEY[kind]) return EXTRA_JOURNEY[kind]!;
  if (kind === 'api') {
    return {
      label: 'Request',
      summary: 'How a call moves from an endpoint, through services, to data and side effects.',
    };
  }
  if (kind === 'library') {
    return {
      label: 'Call path',
      summary: 'How a caller moves from the public entry into internals and examples.',
    };
  }
  if (kind === 'cli') {
    return { label: 'Command', summary: 'How a command moves from the entry into the core work.' };
  }
  if (kind === 'game') {
    return { label: 'Play path', summary: 'How a scene reaches scripts, assets, and the engine.' };
  }
  if (kind === 'data') {
    return {
      label: 'Pipeline',
      summary: 'How data moves from sources, through transforms, to outputs.',
    };
  }
  if (kind === 'infra') {
    return {
      label: 'Apply path',
      summary: 'How a root module reaches shared modules and environments.',
    };
  }
  if (kind === 'embedded') {
    return {
      label: 'Boot path',
      summary: 'How boot reaches drivers, board config, and host tools.',
    };
  }
  if (kind === 'bot') {
    return {
      label: 'Command path',
      summary: 'How a command or event moves through handlers and services.',
    };
  }
  if (kind === 'chain') {
    return {
      label: 'Call path',
      summary: 'How a contract call reaches libraries, tests, and deploy scripts.',
    };
  }
  if (kind === 'cms') {
    return { label: 'Page path', summary: 'How a page reaches templates, plugins, and content.' };
  }
  if (kind === 'ml') {
    return {
      label: 'Train path',
      summary: 'How data reaches training, evaluation, and a saved model.',
    };
  }
  if (kind === 'science') {
    return { label: 'Analysis path', summary: 'How an analysis moves from data to a result.' };
  }
  if (kind === 'robotics') {
    return { label: 'Launch path', summary: 'How launch reaches nodes, control, and the robot.' };
  }
  if (kind === 'hardware') {
    return {
      label: 'Signal path',
      summary: 'How a top module reaches RTL, constraints, and tests.',
    };
  }
  if (kind === 'commerce') {
    return { label: 'Shop path', summary: 'How a shopper moves from the storefront to checkout.' };
  }
  if (kind === 'serverless') {
    return {
      label: 'Invoke path',
      summary: 'How an event reaches a handler and the code it calls.',
    };
  }
  if (kind === 'streaming') {
    return { label: 'Stream path', summary: 'How a record moves from a producer to a consumer.' };
  }
  if (kind === 'kernel') {
    return { label: 'Boot path', summary: 'How boot reaches drivers and core subsystems.' };
  }
  if (kind === 'compiler') {
    return {
      label: 'Compile path',
      summary: 'How source moves through parse, analysis, and codegen.',
    };
  }
  if (kind === 'automation') {
    return {
      label: 'Workflow path',
      summary: 'How a trigger reaches jobs and the scripts they run.',
    };
  }
  if (kind === 'agent') {
    return {
      label: 'Turn',
      summary: 'How a turn moves from a prompt, through tools, to memory and a reply.',
    };
  }
  if (kind === 'realtime') {
    return {
      label: 'Live path',
      summary: 'How an event moves from a socket, through handlers, to the other clients.',
    };
  }
  if (kind === 'media') {
    return {
      label: 'Media path',
      summary: 'How media moves from ingest, through processing, to an output.',
    };
  }
  if (kind === 'wasm') {
    return {
      label: 'Call path',
      summary: 'How a host call moves into the module and back out.',
    };
  }
  if (kind === 'operator') {
    return {
      label: 'Reconcile path',
      summary: 'How an event reaches a reconciler and the resources it writes.',
    };
  }
  if (kind === 'simulation') {
    return {
      label: 'Run path',
      summary: 'How a scenario moves through the world step and into results.',
    };
  }
  if (kind === 'analytics') {
    return {
      label: 'Report path',
      summary: 'How source data moves into a dashboard or report.',
    };
  }
  if (kind === 'search') {
    return {
      label: 'Query path',
      summary: 'How a query reaches the index and the ranked results.',
    };
  }
  if (kind === 'notebook') {
    return { label: 'Analysis path', summary: 'How a notebook moves from data to a figure.' };
  }
  if (kind === 'design-system') {
    return {
      label: 'Use path',
      summary: 'How a token reaches a component and the app that imports it.',
    };
  }
  if (kind === 'sdk') {
    return { label: 'Call path', summary: 'How a caller moves from the client into the request.' };
  }
  if (kind === 'iot' || kind === 'home') {
    return { label: 'Device path', summary: 'How a device event reaches an automation or cloud.' };
  }
  if (kind === 'graphics') {
    return { label: 'Frame path', summary: 'How a frame moves from the scene through shaders.' };
  }
  if (kind === 'audio') {
    return {
      label: 'Signal path',
      summary: 'How audio moves from input, through processing, out.',
    };
  }
  if (kind === 'pcb' || kind === 'cad') {
    return { label: 'Design path', summary: 'How a design moves from source files to an export.' };
  }
  if (kind === 'action') {
    return {
      label: 'Run path',
      summary: 'How a workflow input reaches the action and its result.',
    };
  }
  if (kind === 'protocol') {
    return { label: 'Contract path', summary: 'How the spec reaches generated code and callers.' };
  }
  if (kind === 'proxy') {
    return {
      label: 'Request path',
      summary: 'How a request moves from a listener to an upstream.',
    };
  }
  if (kind === 'observability') {
    return { label: 'Signal path', summary: 'How a metric or log reaches a dashboard or alert.' };
  }
  if (kind === 'nix') {
    return { label: 'Build path', summary: 'How a flake output reaches a package or machine.' };
  }
  if (kind === 'workflow') {
    return { label: 'Run path', summary: 'How a trigger moves through tasks to a finished run.' };
  }
  if (kind === 'devtools') {
    return { label: 'Tool path', summary: 'How a command or editor request reaches the core.' };
  }
  if (kind === 'static-site' || kind === 'book' || kind === 'course') {
    return {
      label: 'Read path',
      summary: 'How a reader moves from a page or lesson into the content.',
    };
  }
  if (kind === 'gis' || kind === 'bio' || kind === 'dataset') {
    return {
      label: 'Analysis path',
      summary: 'How source data moves through transforms to a result.',
    };
  }
  if (kind === 'mlops') {
    return {
      label: 'Serve path',
      summary: 'How a model moves from training artifacts to a live endpoint.',
    };
  }
  if (kind === 'mcp') {
    return { label: 'Tool path', summary: 'How a client call reaches a tool and its result.' };
  }
  if (kind === 'gitops') {
    return {
      label: 'Apply path',
      summary: 'How a commit reaches a cluster and the resources it changes.',
    };
  }
  if (kind === 'database') {
    return { label: 'Query path', summary: 'How a query moves through parse, plan, and storage.' };
  }
  if (kind === 'editor') {
    return {
      label: 'Edit path',
      summary: 'How a keystroke reaches the buffer and the files on disk.',
    };
  }
  if (kind === 'mod') {
    return {
      label: 'Hook path',
      summary: 'How a game event reaches the mod and the world it changes.',
    };
  }
  if (kind === 'payments') {
    return {
      label: 'Money path',
      summary: 'How a checkout reaches the processor, webhook, and ledger.',
    };
  }
  if (kind === 'identity') {
    return {
      label: 'Auth path',
      summary: 'How a sign-in reaches tokens, sessions, and the protected call.',
    };
  }
  if (kind === 'industrial') {
    return {
      label: 'Control path',
      summary: 'How a sensor or command reaches the controller and the plant.',
    };
  }
  if (kind === 'microservices') {
    return {
      label: 'Service path',
      summary: 'How a call moves from one service to another and back.',
    };
  }
  if (kind === 'etl') {
    return {
      label: 'Pipeline path',
      summary: 'How a record moves from extract through transform to load.',
    };
  }
  if (kind === 'queue') {
    return {
      label: 'Message path',
      summary: 'How a message moves from a producer through a queue to a consumer.',
    };
  }
  return {
    label: 'Journey',
    summary: 'How work moves from the outside edge, through logic, to data and checks.',
  };
}

function journeyBuckets(kind: AtlasProjectKind): Bucket[] {
  if (kind === 'library') {
    return [
      {
        id: 'entry',
        label: 'Public entry',
        kind: 'api',
        match: (file) =>
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) || file.path === 'src/lib.rs',
      },
      {
        id: 'internals',
        label: 'Internals',
        kind: 'service',
        match: (file) => file.role === 'lib' || file.path.startsWith('src/'),
      },
      {
        id: 'examples',
        label: 'Examples',
        kind: 'ui',
        match: (file) => /(^|\/)(examples?|demo|samples)\//i.test(file.path),
      },
    ];
  }
  if (kind === 'cli') {
    return [
      {
        id: 'commands',
        label: 'Commands',
        kind: 'tooling',
        match: (file) => /(^|\/)(cmd|bin|cli)\//.test(file.path) || /^(main|cli)\./.test(file.name),
      },
      {
        id: 'core',
        label: 'Core',
        kind: 'service',
        match: (file) => ['lib', 'api', 'script'].includes(file.role),
      },
      {
        id: 'io',
        label: 'Files and config',
        kind: 'data',
        match: (file) => ['schema', 'data', 'config'].includes(file.role),
      },
    ];
  }
  if (kind === 'game') {
    return [
      {
        id: 'scenes',
        label: 'Scenes',
        kind: 'ui',
        match: (file) =>
          /\.(tscn|unity|umap)$/i.test(file.path) || /(^|\/)scenes\//i.test(file.path),
      },
      {
        id: 'scripts',
        label: 'Scripts',
        kind: 'service',
        match: (file) => file.ext === '.gd' || /(^|\/)(scripts|gameplay)\//i.test(file.path),
      },
      {
        id: 'assets',
        label: 'Assets',
        kind: 'other',
        match: (file) => file.role === 'asset',
      },
    ];
  }
  if (kind === 'data') {
    return [
      {
        id: 'sources',
        label: 'Sources',
        kind: 'data',
        match: (file) =>
          file.ext === '.ipynb' || /(^|\/)(sources|ingest|raw|notebooks)\//i.test(file.path),
      },
      {
        id: 'transforms',
        label: 'Transforms',
        kind: 'service',
        match: (file) =>
          /(^|\/)(models|transforms|dbt|pipelines|jobs)\//i.test(file.path) || file.ext === '.sql',
      },
      {
        id: 'outputs',
        label: 'Outputs',
        kind: 'infra',
        match: (file) => /(^|\/)(outputs|exports|warehouse)\//i.test(file.path),
      },
    ];
  }
  if (kind === 'infra') {
    return [
      {
        id: 'roots',
        label: 'Roots',
        kind: 'infra',
        match: (file) => file.ext === '.tf' && !file.path.includes('/modules/'),
      },
      {
        id: 'modules',
        label: 'Modules',
        kind: 'infra',
        match: (file) => /(^|\/)modules\//i.test(file.path),
      },
      {
        id: 'envs',
        label: 'Environments',
        kind: 'tooling',
        match: (file) => /(^|\/)(envs|environments|overlays)\//i.test(file.path),
      },
    ];
  }
  if (kind === 'embedded') {
    return [
      {
        id: 'boot',
        label: 'Boot',
        kind: 'service',
        match: (file) => file.ext === '.ino' || /^(main|setup)\./i.test(file.name),
      },
      {
        id: 'drivers',
        label: 'Drivers',
        kind: 'service',
        match: (file) => ['lib', 'script'].includes(file.role),
      },
      {
        id: 'board',
        label: 'Board',
        kind: 'tooling',
        match: (file) =>
          file.role === 'config' || /(^|\/)(platformio\.ini|sdkconfig)$/.test(file.path),
      },
    ];
  }
  return [
    {
      id: 'edge',
      label: kind === 'api' ? 'Endpoints and jobs' : 'Pages and entries',
      kind: 'ui',
      match: (file) =>
        file.role === 'route' ||
        file.role === 'api' ||
        /(^|\/)(jobs|workers|tasks|cron|consumers)\//i.test(file.path),
    },
    {
      id: 'logic',
      label: 'Services and logic',
      kind: 'service',
      match: (file) => ['lib', 'script', 'component', 'ui'].includes(file.role),
    },
    {
      id: 'data',
      label: 'Data and content',
      kind: 'data',
      match: (file) => ['schema', 'data', 'content'].includes(file.role),
    },
    {
      id: 'checks',
      label: 'Checks',
      kind: 'tooling',
      match: (file) => file.role === 'test',
    },
  ];
}

function journeyPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
  profile: AtlasProjectProfile,
): AtlasPerspective {
  const copy = journeyCopy(profile.kind);
  const traced = graphJourney(files, edges, profile, copy);
  if (traced) return traced;
  const usable = files.filter((file) => file.role !== 'doc');
  const { nodes, groupOf } = takeBuckets(usable, journeyBuckets(profile.kind));
  if (nodes.length < 2) {
    return perspective('journey', copy.label, copy.summary, [], []);
  }
  return perspective(
    'journey',
    copy.label,
    copy.summary,
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} on this step`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function contractsPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const buckets: Bucket[] = [
    {
      id: 'http',
      label: 'HTTP handlers',
      kind: 'api',
      match: (file) => file.role === 'api',
    },
    {
      id: 'pages',
      label: 'Pages and screens',
      kind: 'ui',
      match: (file) => file.role === 'route',
    },
    {
      id: 'schemas',
      label: 'Schemas and types',
      kind: 'data',
      match: (file) =>
        file.role === 'schema' || ['.sql', '.prisma', '.graphql', '.proto'].includes(file.ext),
    },
    {
      id: 'exports',
      label: 'Exported modules',
      kind: 'service',
      match: (file) =>
        file.exportsList.length > 0 &&
        (file.dependents.length > 0 ||
          /^(src\/)?(index|lib|mod)\.[^.]+$/.test(file.path) ||
          file.path === 'src/lib.rs'),
    },
    {
      id: 'hooks',
      label: 'Host hooks',
      kind: 'api',
      match: (file) =>
        /(^|\/)(manifest\.json|background|content|popup|plugin)/i.test(file.path) ||
        file.name === 'functions.php',
    },
  ];
  const { nodes, groupOf } = takeBuckets(files, buckets);
  return perspective(
    'contracts',
    'Contracts',
    'The seams other code is allowed to depend on: handlers, pages, schemas, and exports.',
    nodes.map((item) => ({
      ...item,
      detail: `${item.files.length} file${item.files.length === 1 ? '' : 's'} other code can rely on`,
    })),
    groupEdges(edges, (path) => groupOf.get(path)),
  );
}

function boundaryKey(path: string): string {
  const parts = path.split('/');
  if (parts.length === 1) return 'root';
  if (
    ['apps', 'packages', 'services', 'libs', 'crates', 'modules'].includes(parts[0]!) &&
    parts[1]
  ) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0]!;
}

function boundariesPerspective(
  files: readonly AtlasFile[],
  edges: readonly AtlasEdge[],
): AtlasPerspective {
  const groups = new Map<string, AtlasFile[]>();
  for (const file of files) {
    const key = boundaryKey(file.path);
    const list = groups.get(key) ?? [];
    list.push(file);
    groups.set(key, list);
  }
  const nodes = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 16)
    .map(([id, group]) =>
      node(
        id,
        id === 'root' ? 'Project root' : id,
        id.startsWith('apps/') ? 'ui' : id.startsWith('services/') ? 'api' : 'service',
        group.map((file) => file.path),
        `${group.length} files in this boundary`,
        group.reduce((sum, file) => sum + Math.max(file.lines, 1), 0),
      ),
    );
  if (nodes.length < 2) {
    return perspective(
      'boundaries',
      'Boundaries',
      'Packages and top-level folders, and the imports that cross them.',
      [],
      [],
    );
  }
  const kept = new Set(nodes.map((item) => item.id));
  const groupOf = new Map<string, string>();
  for (const item of nodes) for (const path of item.files) groupOf.set(path, item.id);
  const crossing = groupEdges(edges, (path) => {
    const key = groupOf.get(path);
    return key && kept.has(key) ? key : undefined;
  });
  return perspective(
    'boundaries',
    'Boundaries',
    'Packages and top-level folders, and the imports that cross from one into another.',
    nodes,
    crossing,
  );
}

export function buildPerspectives(input: {
  files: readonly AtlasFile[];
  edges: readonly AtlasEdge[];
  systems: AtlasSystemMap;
  hotspots: readonly AtlasHotspotCandidate[];
  safety: AtlasSafetyOverlay;
  cycles: readonly string[][];
  deploymentFiles: readonly string[];
  deploymentTargets?: ReadonlyArray<{ id: string; name: string; files: string[] }>;
  profile: AtlasProjectProfile;
}): AtlasPerspective[] {
  const all = [
    shapePerspective(input.files, input.edges, input.profile),
    systemsPerspective(input.systems),
    surfacePerspective(input.files, input.edges, input.profile),
    journeyPerspective(input.files, input.edges, input.profile),
    contractsPerspective(input.files, input.edges),
    boundariesPerspective(input.files, input.edges),
    gravityPerspective(input.files, input.edges, input.systems),
    dataPerspective(input.files, input.edges),
    riskPerspective(input.files, input.edges, input.hotspots, input.safety, input.cycles),
    proofPerspective(input.files, input.edges, input.systems),
    shipPerspective(input.files, input.deploymentFiles, input.deploymentTargets ?? []),
    briefPerspective(input.files, input.profile),
    planPerspective(
      input.files,
      input.profile,
      input.hotspots,
      input.safety,
      input.deploymentFiles,
    ),
    startPerspective(input.files, input.edges, input.profile),
    runtimePerspective(input.files, input.edges, input.profile),
    outsidePerspective(input.files, input.edges),
    statePerspective(input.files, input.edges),
    controlPerspective(input.files, input.edges),
    trustPerspective(input.files, input.edges, input.profile),
    impactPerspective(input.files, input.edges),
    failurePerspective(input.files, input.edges),
    observePerspective(input.files, input.edges),
    concurrencyPerspective(input.files, input.edges, input.profile),
    seamsPerspective(input.files, input.edges, input.cycles),
    gapsPerspective(input.files, input.profile),
    localPerspective(input.files, input.edges),
    buildPerspective(input.files, input.edges),
    timePerspective(input.files, input.edges),
    costPerspective(input.files, input.edges),
    languagesPerspective(input.files, input.edges),
    wordsPerspective(input.files, input.edges),
    unknownPerspective(input.files),
    actorsPerspective(input.files, input.edges, input.profile),
    environmentsPerspective(input.files, input.edges),
    dependenciesPerspective(input.files, input.edges),
    questionsPerspective(input.files, input.profile),
    handoffsPerspective(input.files, input.edges),
    generatedPerspective(input.files, input.edges),
    lifecyclePerspective(input.files, input.edges, input.profile),
    permissionsPerspective(input.files, input.edges),
    lineagePerspective(input.files, input.edges),
    recoveryPerspective(input.files, input.edges),
    hotpathPerspective(input.files, input.edges, input.profile),
    secretsPerspective(input.files, input.edges),
    ownershipPerspective(input.files, input.edges),
    supplyPerspective(input.files, input.edges),
    examplesPerspective(input.files, input.edges),
    purposePerspective(input.files, input.profile),
    changePerspective(input.files),
    couplingPerspective(input.files, input.edges),
    privacyPerspective(input.files, input.edges),
    qualityPerspective(input.files, input.edges),
    runbookPerspective(input.files, input.edges),
    eventsPerspective(input.files, input.edges),
    layeringPerspective(input.files, input.edges),
    tensionPerspective(input.files),
    configPerspective(input.files, input.edges),
    humanPerspective(input.files, input.edges),
    compatPerspective(input.files, input.edges),
    outcomePerspective(input.files, input.edges, input.profile),
    interfacesPerspective(input.files, input.edges, input.profile),
    assumptionsPerspective(input.files, input.edges),
    decisionsPerspective(input.files, input.edges, input.profile),
    topologyPerspective(input.files, input.edges, input.profile),
    invariantsPerspective(input.files, input.edges),
    performancePerspective(input.files, input.edges, input.profile),
    evolutionPerspective(input.files, input.edges),
    workshopPerspective(input.files, input.edges),
    localePerspective(input.files, input.edges),
    tenancyPerspective(input.files, input.edges),
    compliancePerspective(input.files, input.edges),
    feedbackPerspective(input.files, input.edges, input.profile),
    promisePerspective(input.files, input.edges, input.profile),
    firstRunPerspective(input.files, input.edges, input.profile),
    integrationsPerspective(input.files, input.edges),
    releasePerspective(input.files, input.edges, input.profile),
    schedulePerspective(input.files, input.edges, input.profile),
    syncPerspective(input.files, input.edges, input.profile),
    devicePerspective(input.files, input.edges, input.profile),
    moneyPerspective(input.files, input.edges),
    safetyPerspective(input.files, input.edges, input.profile),
    experimentPerspective(input.files, input.edges, input.profile),
    orphansPerspective(input.files, input.edges, input.profile),
  ];
  return all.filter((item) => item.nodes.length > 0);
}
