import type {
  AtlasCapability,
  AtlasEntryStyle,
  AtlasFile,
  AtlasManifest,
  AtlasPerspectiveId,
  AtlasProjectKind,
  AtlasProjectProfile,
  AtlasStackItem,
} from './types.ts';

export const KIND_LABEL: Record<AtlasProjectKind, string> = {
  website: 'Website',
  'web-app': 'Web app',
  api: 'API service',
  mobile: 'Mobile app',
  desktop: 'Desktop app',
  library: 'Library',
  cli: 'Command-line tool',
  monorepo: 'Monorepo',
  data: 'Data or ML project',
  infra: 'Infrastructure',
  game: 'Game',
  docs: 'Documentation',
  extension: 'Browser extension',
  embedded: 'Embedded or firmware',
  plugin: 'Editor or CMS plugin',
  cms: 'CMS or site theme',
  chain: 'Smart-contract project',
  bot: 'Bot or automation',
  ml: 'Machine learning project',
  science: 'Scientific computing project',
  robotics: 'Robotics project',
  hardware: 'Hardware design',
  commerce: 'Commerce project',
  serverless: 'Serverless project',
  streaming: 'Streaming project',
  kernel: 'Kernel or systems project',
  compiler: 'Compiler or language tool',
  automation: 'Automation workflows',
  agent: 'Agent or LLM app',
  realtime: 'Realtime app',
  media: 'Media project',
  wasm: 'WebAssembly project',
  operator: 'Kubernetes operator',
  simulation: 'Simulation project',
  analytics: 'Analytics project',
  search: 'Search project',
  notebook: 'Notebook project',
  'design-system': 'Design system',
  sdk: 'SDK or client library',
  iot: 'IoT project',
  graphics: 'Graphics project',
  audio: 'Audio project',
  pcb: 'PCB design',
  action: 'GitHub Action',
  protocol: 'Protocol or API spec',
  proxy: 'Proxy or gateway',
  observability: 'Observability stack',
  home: 'Home automation',
  cad: 'CAD project',
  nix: 'Nix project',
  workflow: 'Workflow engine project',
  devtools: 'Developer tool',
  'static-site': 'Static site',
  gis: 'Geospatial project',
  bio: 'Bioinformatics project',
  mlops: 'MLOps project',
  mcp: 'MCP server',
  gitops: 'GitOps project',
  database: 'Database project',
  editor: 'Editor project',
  mod: 'Game mod',
  book: 'Book or long-form project',
  payments: 'Payments project',
  identity: 'Identity project',
  course: 'Course or tutorial',
  dataset: 'Dataset project',
  industrial: 'Industrial control project',
  microservices: 'Microservices project',
  etl: 'ETL project',
  queue: 'Queue or broker project',
  rag: 'Retrieval or RAG project',
  eval: 'Eval or benchmark project',
  crawler: 'Crawler or scraper',
  dashboard: 'Dashboard or admin tool',
  ledger: 'Ledger or accounting project',
  healthcare: 'Healthcare project',
  xr: 'AR, VR, or XR project',
  vision: 'Computer vision project',
  speech: 'Speech or voice project',
  pwa: 'Offline or installable web app',
  lsp: 'Language server',
  linter: 'Linter or formatter',
  serving: 'Model serving project',
  dataapp: 'Data app',
  research: 'Research project',
  chat: 'Chat or messaging project',
  webrtc: 'Realtime media project',
  gpu: 'GPU or compute project',
  hpc: 'HPC or cluster project',
  crm: 'CRM or helpdesk project',
  pos: 'Point of sale project',
  logistics: 'Logistics or fleet project',
  privacy: 'Privacy or consent project',
  sre: 'SRE or reliability project',
  marketplace: 'Marketplace project',
  social: 'Social project',
  email: 'Email project',
  notify: 'Notification project',
  lms: 'Learning platform',
  unity: 'Unity project',
  godot: 'Godot project',
  unreal: 'Unreal project',
  ansible: 'Ansible project',
  helm: 'Helm chart project',
  wallet: 'Wallet project',
  recommend: 'Recommendation project',
  ads: 'Ads project',
  booking: 'Booking project',
  insurance: 'Insurance project',
  interpreter: 'Interpreter or runtime project',
  terraform: 'Terraform project',
  kubernetes: 'Kubernetes project',
  shopify: 'Shopify project',
  laravel: 'Laravel project',
  rails: 'Rails project',
  django: 'Django project',
  mixed: 'Mixed project',
};

const ENTRY_LABEL: Record<AtlasEntryStyle, string> = {
  ui: 'a user interface',
  http: 'HTTP',
  cli: 'commands',
  events: 'jobs or events',
  files: 'files or a public package API',
  device: 'a device or game loop',
};

function countExt(files: readonly AtlasFile[], exts: readonly string[]): number {
  const set = new Set(exts);
  return files.filter((file) => set.has(file.ext)).length;
}

function hasStack(stack: readonly AtlasStackItem[], ids: readonly string[]): boolean {
  return stack.some((item) => ids.includes(item.id));
}

function roleCount(files: readonly AtlasFile[], roles: readonly AtlasFile['role'][]): number {
  return files.filter((file) => roles.includes(file.role)).length;
}

function linesIn(files: readonly AtlasFile[], prefix: string): number {
  return files
    .filter((file) => file.path.startsWith(prefix))
    .reduce((sum, file) => sum + file.lines, 0);
}

function detectEntries(
  files: readonly AtlasFile[],
  stack: readonly AtlasStackItem[],
  paths: readonly string[],
  kind: AtlasProjectKind,
): AtlasEntryStyle[] {
  const entries: AtlasEntryStyle[] = [];
  const add = (entry: AtlasEntryStyle) => {
    if (!entries.includes(entry)) entries.push(entry);
  };
  if (
    roleCount(files, ['route', 'component', 'ui', 'layout', 'section']) > 0 ||
    hasStack(stack, ['flutter', 'react-native', 'expo', 'android', 'electron', 'tauri'])
  ) {
    add('ui');
  }
  if (
    roleCount(files, ['api']) > 0 ||
    hasStack(stack, [
      'fastapi',
      'flask',
      'django',
      'express',
      'nestjs',
      'gin',
      'rails',
      'laravel',
      'spring',
    ])
  ) {
    add('http');
  }
  if (
    kind === 'cli' ||
    paths.some((path) => /(^|\/)(cmd|bin|cli)\//.test(path) || /(^|\/)main\.(go|rs|py)$/.test(path))
  ) {
    add('cli');
  }
  if (paths.some((path) => /(^|\/)(jobs|workers|tasks|cron|consumers|queues)\//i.test(path))) {
    add('events');
  }
  if (
    kind === 'library' ||
    kind === 'data' ||
    paths.some((path) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(path) || path === 'src/lib.rs')
  ) {
    add('files');
  }
  if (
    kind === 'embedded' ||
    kind === 'game' ||
    kind === 'robotics' ||
    kind === 'hardware' ||
    kind === 'kernel'
  ) {
    add('device');
  }
  if (kind === 'commerce') add('ui');
  if (kind === 'serverless') add('http');
  if (kind === 'streaming' || kind === 'automation' || kind === 'bot') add('events');
  if (kind === 'ml' || kind === 'science' || kind === 'compiler' || kind === 'wasm') add('files');
  if (kind === 'agent') add('http');
  if (kind === 'realtime') add('events');
  if (kind === 'media' || kind === 'simulation' || kind === 'analytics' || kind === 'search') {
    add('files');
  }
  if (kind === 'operator') add('events');
  if (kind === 'notebook' || kind === 'cad' || kind === 'pcb' || kind === 'nix') add('files');
  if (kind === 'design-system' || kind === 'sdk' || kind === 'protocol') add('files');
  if (kind === 'iot' || kind === 'home' || kind === 'audio' || kind === 'graphics') add('device');
  if (kind === 'action' || kind === 'observability') add('events');
  if (kind === 'proxy') add('http');
  if (kind === 'workflow' || kind === 'gitops' || kind === 'mlops') add('events');
  if (kind === 'devtools' || kind === 'mcp' || kind === 'database') add('cli');
  if (kind === 'static-site' || kind === 'book' || kind === 'course') add('files');
  if (kind === 'gis' || kind === 'bio' || kind === 'dataset') add('files');
  if (kind === 'editor' || kind === 'mod') add('ui');
  if (kind === 'payments' || kind === 'identity') add('http');
  if (kind === 'industrial') add('device');
  if (kind === 'microservices') add('http');
  if (kind === 'etl') add('files');
  if (kind === 'queue') add('events');
  if (kind === 'rag' || kind === 'serving' || kind === 'chat' || kind === 'crm') add('http');
  if (kind === 'eval' || kind === 'research' || kind === 'dataapp') add('files');
  if (kind === 'crawler' || kind === 'sre') add('cli');
  if (kind === 'dashboard' || kind === 'pos' || kind === 'pwa' || kind === 'healthcare') add('ui');
  if (kind === 'ledger' || kind === 'privacy') add('http');
  if (kind === 'xr' || kind === 'vision' || kind === 'speech' || kind === 'gpu') add('device');
  if (kind === 'lsp' || kind === 'linter') add('cli');
  if (kind === 'webrtc' || kind === 'logistics') add('events');
  if (kind === 'hpc') add('files');
  if (kind === 'marketplace' || kind === 'social' || kind === 'lms' || kind === 'booking')
    add('ui');
  if (kind === 'email' || kind === 'notify') add('events');
  if (kind === 'unity' || kind === 'godot' || kind === 'unreal') add('device');
  if (kind === 'ansible' || kind === 'helm') add('cli');
  if (kind === 'wallet' || kind === 'insurance') add('http');
  if (kind === 'recommend' || kind === 'ads') add('http');
  if (kind === 'interpreter') add('cli');
  if (kind === 'terraform' || kind === 'kubernetes') add('cli');
  if (kind === 'shopify' || kind === 'laravel' || kind === 'rails' || kind === 'django') add('ui');
  if (kind === 'laravel' || kind === 'rails' || kind === 'django') add('http');
  return entries;
}

/** Reads what kind of project this is, so the map and story can speak its language. */
export function detectProjectProfile(
  files: readonly AtlasFile[],
  stack: readonly AtlasStackItem[],
  paths: readonly string[] = files.map((file) => file.path),
): AtlasProjectProfile {
  const signals: string[] = [];
  const scores = new Map<AtlasProjectKind, number>();
  const add = (kind: AtlasProjectKind, score: number, signal?: string) => {
    scores.set(kind, (scores.get(kind) ?? 0) + score);
    if (signal && !signals.includes(signal)) signals.push(signal);
  };

  const code = files.filter((file) => !['doc', 'asset', 'other', 'test'].includes(file.role));
  const routes = roleCount(files, ['route']);
  const apis = roleCount(files, ['api']);
  const components = roleCount(files, ['component', 'ui', 'section', 'block', 'layout']);
  const schemas = roleCount(files, ['schema', 'data']);
  const docs = files.filter((file) => file.role === 'doc').length;
  const infraFiles = files.filter(
    (file) =>
      file.role === 'ci' ||
      file.ext === '.tf' ||
      /(^|\/)(k8s|kubernetes|helm|charts|ansible|pulumi)\//i.test(file.path),
  ).length;
  const notebooks = countExt(files, ['.ipynb']);
  const shaders = countExt(files, ['.gd', '.unity', '.shader', '.hlsl']);
  const firmware = countExt(files, ['.ino']);
  const scienceFiles =
    countExt(files, ['.r', '.jl', '.f', '.f90', '.for']) +
    (hasStack(stack, ['ios', 'swift', 'android']) ? 0 : countExt(files, ['.m']));
  const hdlFiles = countExt(files, ['.v', '.sv', '.vh', '.vhd', '.vhdl']);
  const workflowFiles = paths.filter((path) =>
    /(^|\/)\.github\/workflows\/.+\.ya?ml$|(^|\/)\.gitlab-ci\.ya?ml$/.test(path),
  ).length;

  if (
    paths.some(
      (path) => path === 'pnpm-workspace.yaml' || path === 'turbo.json' || path === 'nx.json',
    )
  ) {
    add('monorepo', 8, 'workspace config');
  }
  if (paths.some((path) => /^(apps|packages|services)\//.test(path))) {
    add('monorepo', 4, 'apps or packages folders');
  }

  if (hasStack(stack, ['flutter', 'react-native', 'expo', 'android', 'ios', 'swift'])) {
    add(
      'mobile',
      10,
      stack.find((item) =>
        ['flutter', 'react-native', 'expo', 'android', 'ios', 'swift'].includes(item.id),
      )?.name,
    );
  }
  if (
    paths.some(
      (path) =>
        /(^|\/)AndroidManifest\.xml$/.test(path) ||
        path.endsWith('.xcodeproj/project.pbxproj') ||
        /(^|\/)Info\.plist$/.test(path),
    )
  ) {
    add('mobile', 8, 'native mobile project');
  }
  if (hasStack(stack, ['astro', 'next', 'nuxt', 'sveltekit', 'remix', 'gatsby'])) {
    add(
      apis > 0 ? 'web-app' : 'website',
      8,
      stack.find((item) => item.category === 'framework')?.name,
    );
  }
  if (hasStack(stack, ['react', 'vue', 'svelte', 'angular', 'solid']) && routes + components > 0) {
    add('web-app', 5, 'UI framework');
  }

  const serverFramework = stack.find((item) =>
    [
      'fastapi',
      'flask',
      'django',
      'drf',
      'express',
      'fastify',
      'nestjs',
      'gin',
      'echo',
      'fiber',
      'axum',
      'actix',
      'rails',
      'laravel',
      'spring',
      'aspnet',
      'phoenix',
    ].includes(item.id),
  );
  const backendLines =
    linesIn(files, 'backend/') + linesIn(files, 'server/') + linesIn(files, 'api/');
  const frontendLines =
    linesIn(files, 'frontend/') +
    linesIn(files, 'web/') +
    linesIn(files, 'client/') +
    linesIn(files, 'ui/');
  if (serverFramework) {
    // A folder of pages does not make a backend service into a website.
    const uiHeavy = routes > apis && frontendLines >= backendLines;
    add(uiHeavy ? 'web-app' : 'api', 8, serverFramework.name);
  }
  if (hasStack(stack, ['electron', 'tauri'])) add('desktop', 10, 'desktop shell');
  if (
    paths.some(
      (path) =>
        /(^|\/)(project\.godot|ProjectSettings\/ProjectVersion\.txt)$/.test(path) ||
        path.endsWith('.uproject'),
    ) ||
    hasStack(stack, ['godot', 'unity', 'unreal', 'bevy']) ||
    shaders > 2
  ) {
    add('game', 10, 'game project files');
  }
  if (infraFiles >= 3 && infraFiles >= code.length * 0.35) {
    add('infra', 9, `${infraFiles} infrastructure files`);
  }
  if (
    paths.some((path) =>
      /(^|\/)(Chart\.yaml|kustomization\.ya?ml|Pulumi\.yaml|serverless\.ya?ml)$/.test(path),
    )
  ) {
    add('infra', 8, 'infrastructure config');
  }
  if (
    notebooks > 0 ||
    hasStack(stack, ['dbt', 'pytorch', 'tensorflow', 'sklearn', 'airflow']) ||
    paths.some((path) => /(^|\/)(dbt_project\.yml|airflow)/i.test(path))
  ) {
    add('data', 8, notebooks > 0 ? `${notebooks} notebooks` : 'data pipeline files');
  }
  if (schemas > 4 && apis === 0 && routes === 0) add('data', 3, 'many schema or data files');
  if (
    hasStack(stack, ['pytorch', 'tensorflow', 'sklearn']) ||
    paths.some((path) =>
      /(^|\/)(train|finetune|inference|serve)[-_.].*\.(py|ipynb)$|(^|\/)(checkpoints|weights|models)\/.+\.(pt|pth|onnx|safetensors|ckpt)$/i.test(
        path,
      ),
    ) ||
    paths.some((path) => /(^|\/)(huggingface|transformers)\b/i.test(path))
  ) {
    add('ml', apis > 0 || routes > 0 ? 6 : 10, 'training or model files');
  }
  if (
    scienceFiles > 0 ||
    paths.some((path) => /(^|\/)(DESCRIPTION|Project\.toml|NAMESPACE)$/.test(path))
  ) {
    add(
      'science',
      apis > 0 || routes > 0 ? 4 : scienceFiles > 1 ? 9 : 7,
      scienceFiles > 0 ? `${scienceFiles} scientific source files` : 'scientific project files',
    );
  }
  if (
    paths.some((path) => /\.(urdf|xacro|launch\.py|launch\.xml)$/i.test(path)) ||
    (paths.some((path) => /(^|\/)package\.xml$/.test(path)) &&
      paths.some((path) => /(^|\/)(launch|urdf|msg|srv)\//i.test(path)))
  ) {
    add('robotics', 10, 'robot description or launch files');
  }
  if (
    hdlFiles > 0 ||
    paths.some((path) => /\.(xdc|sdc|qsf)$/i.test(path) || /(^|\/)(rtl|hdl|fpga)\//i.test(path))
  ) {
    add(
      'hardware',
      10,
      hdlFiles > 0 ? `${hdlFiles} hardware description files` : 'FPGA project files',
    );
  }
  if (
    paths.some(
      (path) => /\.liquid$/i.test(path) || /(^|\/)(theme\.liquid|shopify\.theme)/i.test(path),
    ) ||
    paths.some((path) => /(^|\/)(woocommerce|magento|saleor)\b/i.test(path))
  ) {
    add('commerce', 9, 'storefront or commerce files');
  }
  if (
    paths.some((path) =>
      /(^|\/)(wrangler\.toml|serverless\.ya?ml|template\.ya?ml|samconfig\.toml)$/.test(path),
    ) ||
    paths.some((path) => /(^|\/)(netlify\/functions|functions|lambda)\//i.test(path))
  ) {
    add('serverless', 9, 'function or edge deploy files');
  }
  if (
    paths.some((path) => /(^|\/)(kafka|flink|spark|consumers|streams)\//i.test(path)) ||
    paths.some((path) => /(^|\/)(consumer|producer|stream)[-_.]/i.test(path.split('/').pop() ?? ''))
  ) {
    add('streaming', 8, 'stream or consumer files');
  }
  if (
    paths.some((path) => /(^|\/)(Kconfig|Kbuild)$/.test(path)) &&
    paths.some((path) => /(^|\/)(arch|drivers|kernel|mm|fs)\//.test(path))
  ) {
    add('kernel', 10, 'kernel tree');
  }
  if (
    paths.some((path) => /\.(g4|y|yy|l|ll)$/i.test(path)) ||
    paths.some((path) => /(^|\/)(lexer|parser|grammar|compiler)\//i.test(path))
  ) {
    add('compiler', 9, 'grammar or compiler sources');
  }
  if (
    workflowFiles >= 2 &&
    workflowFiles >= code.length &&
    docs + workflowFiles >= files.length * 0.6
  ) {
    add('automation', 8, `${workflowFiles} workflow files`);
  }

  const llmImport = files.some((file) =>
    file.externalImports.some((name) =>
      /openai|anthropic|langchain|llama[-_]?index|crewai|autogen|@ai-sdk|google\/generative|cohere|ollama/i.test(
        name,
      ),
    ),
  );
  const codePath = (path: string) =>
    !/\.(md|mdx|txt|json|ya?ml)$/i.test(path) && !path.startsWith('docs/');
  const agentPaths = paths.filter(
    (path) => codePath(path) && /(^|\/)(agents?|prompts?|rag|embeddings?)\//i.test(path),
  ).length;
  const toolPaths = paths.filter((path) => codePath(path) && /(^|\/)tools\//i.test(path)).length;
  if (agentPaths >= 2 || (llmImport && (agentPaths >= 1 || toolPaths >= 1 || apis + routes > 0))) {
    add(
      'agent',
      agentPaths >= 2 || llmImport ? 10 : 8,
      llmImport ? 'model client and agent files' : `${agentPaths} agent or prompt paths`,
    );
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(socket\.io|socket\.io-client|ws|uWebSockets\.js|livekit-client|pusher|ably)$/i.test(
          name,
        ),
      ),
    ) ||
    paths.some((path) => /(^|\/)(sockets?|realtime|webrtc)\//i.test(path))
  ) {
    add('realtime', 9, 'realtime sockets or channels');
  }
  if (
    paths.some((path) => /(^|\/)(ffmpeg|transcode|codec)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(ffmpeg|fluent-ffmpeg|opencv|librosa|moviepy)$/i.test(name),
      ),
    )
  ) {
    add('media', 9, 'media processing files');
  }
  if (
    countExt(files, ['.wasm', '.wat']) > 0 ||
    (paths.some((path) => /(^|\/)wasm\//i.test(path)) &&
      paths.some((path) => path === 'Cargo.toml' || /(^|\/)(wasm-pack|emscripten)/i.test(path)))
  ) {
    add('wasm', 9, 'WebAssembly artifacts or sources');
  }
  if (
    paths.some((path) => path === 'PROJECT' || /(^|\/)config\/crd\//.test(path)) &&
    paths.some((path) => /reconcil/i.test(path))
  ) {
    add('operator', 10, 'operator controllers');
  }
  if (
    paths.some((path) => /(^|\/)(simulation|mujoco|gazebo)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(mujoco|pybullet|box2d|rapier)$/i.test(name)),
    )
  ) {
    add('simulation', 9, 'simulation or physics files');
  }
  if (
    paths.some((path) => /(^|\/)(dashboards?|looker|metabase|superset)\//i.test(path)) ||
    paths.some((path) => /(^|\/)(looker|metabase|superset)\b/i.test(path))
  ) {
    add('analytics', 8, 'dashboards or reporting files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /elasticsearch|opensearch|meilisearch|typesense|algoliasearch|lunr|flexsearch/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(indexers?|lucene)\//i.test(path))
  ) {
    add('search', 9, 'search index or query files');
  }

  const researchNotebooks = countExt(files, ['.ipynb', '.qmd']);
  const sourceLike = files.filter(
    (file) => !['doc', 'asset', 'config', 'ci', 'test'].includes(file.role),
  ).length;
  if (researchNotebooks >= 2 && researchNotebooks * 2 >= Math.max(sourceLike, 1)) {
    add('notebook', 9, `${researchNotebooks} notebooks`);
  }
  const stories = paths.filter((path) =>
    /\.stories\.[cm]?[jt]sx?$|\.story\.[cm]?[jt]sx?$/.test(path),
  ).length;
  const hasTokens = paths.some(
    (path) =>
      /(^|\/)(packages\/tokens|src\/tokens|design-tokens)\//.test(path) ||
      /(^|\/)tokens\.(css|json)$/.test(path),
  );
  const hasComponentPackage = paths.some((path) =>
    /(^|\/)(packages\/components|packages\/ui)\//.test(path),
  );
  if ((hasTokens && hasComponentPackage) || stories >= 4) {
    add(
      'design-system',
      hasTokens && hasComponentPackage ? 12 : 9,
      stories >= 4 ? `${stories} stories` : 'tokens and component packages',
    );
  }
  if (
    routes === 0 &&
    apis === 0 &&
    components < 3 &&
    (paths.some((path) => /(^|\/)(sdk|clients?)\//i.test(path)) ||
      paths.some((path) => /(openapi-generator|orval|openapi-typescript)/i.test(path)) ||
      (paths.some((path) => /(^|\/)(openapi|swagger)\.(json|ya?ml)$/i.test(path)) &&
        paths.some((path) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(path))))
  ) {
    add('sdk', 10, 'client SDK files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) => /^(mqtt|paho-mqtt|aws-iot|azure-iot)/i.test(name)),
    ) ||
    paths.some((path) => /(^|\/)(devices|mqtt|iot)\//i.test(path))
  ) {
    add('iot', 9, 'device or MQTT files');
  }
  const shaderFiles = countExt(files, ['.glsl', '.frag', '.vert', '.hlsl', '.metal', '.wgsl']);
  if (
    shaderFiles >= 3 ||
    (paths.some((path) => /(^|\/)(shaders?|render|graphics)\//i.test(path)) &&
      files.some((file) =>
        file.externalImports.some((name) =>
          /^(three|babylonjs|@babylonjs|wgpu|vulkan)/i.test(name),
        ),
      ))
  ) {
    add(
      'graphics',
      shaderFiles >= 3 ? 9 : 8,
      shaderFiles > 0 ? `${shaderFiles} shader files` : 'graphics libraries',
    );
  }
  if (
    paths.some(
      (path) => /\.(vst3|component)$/i.test(path) || /(^|\/)(JuceLibraryCode|vst)\//i.test(path),
    ) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(juce|tone|web-audio|node-web-audio-api)$/i.test(name)),
    )
  ) {
    add('audio', 9, 'audio or plugin files');
  }
  if (paths.some((path) => /\.(kicad_pcb|kicad_sch|kicad_pro|brd|sch)$/i.test(path))) {
    add('pcb', 10, 'PCB design files');
  }
  if (paths.some((path) => path === 'action.yml' || path === 'action.yaml')) {
    add('action', 10, 'GitHub Action metadata');
  }
  const specFiles = paths.filter((path) =>
    /(^|\/)(openapi|swagger)\.(json|ya?ml)$|\.proto$|\.(graphql|gql)$/i.test(path),
  ).length;
  if (specFiles >= 1 && specFiles * 2 >= Math.max(code.length, 1) && routes === 0 && apis === 0) {
    add('protocol', 9, `${specFiles} spec files`);
  }
  if (
    (hasStack(stack, ['nginx', 'caddy']) ||
      paths.some((path) => /(^|\/)(envoy\.ya?ml|haproxy\.cfg)$/.test(path))) &&
    code.length < 12 &&
    routes === 0
  ) {
    add('proxy', 9, 'proxy or gateway config');
  }
  if (
    paths.some((path) => /(^|\/)(dashboards|grafana|prometheus|alertmanager)\//i.test(path)) &&
    paths.some((path) => /(dashboard|alert|rule).*\.(json|ya?ml)$/i.test(path)) &&
    routes === 0
  ) {
    add('observability', 9, 'dashboards or alert rules');
  }
  if (
    paths.some(
      (path) =>
        /(^|\/)custom_components\//.test(path) ||
        /(^|\/)homeassistant\//i.test(path) ||
        (path === 'configuration.yaml' &&
          paths.some((item) => item === 'automations.yaml' || item === 'scripts.yaml')),
    )
  ) {
    add('home', 9, 'home automation config');
  }
  if (paths.some((path) => /\.(scad|fcstd|step|stp|iges)$/i.test(path))) {
    add('cad', 9, 'CAD files');
  }
  const nixFiles = paths.filter((path) => path.endsWith('.nix') || path === 'flake.lock').length;
  if (paths.includes('flake.nix') && nixFiles >= 2) {
    add('nix', 9, `${nixFiles} Nix files`);
  }
  if (
    paths.some((path) =>
      /(^|\/)(dags|workflows)\/.+\.(py|ya?ml)$|(^|\/)(temporal|prefect|dagster)\b/i.test(path),
    ) ||
    paths.some((path) =>
      /(^|\/)(airflow\.cfg|prefect\.yaml|dagster\.yaml|n8n\.json)$/i.test(path),
    ) ||
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(temporalio|@temporalio|prefect|dagster|apache-airflow|n8n)/i.test(name),
      ),
    )
  ) {
    add('workflow', 10, 'workflow or DAG files');
  }
  if (
    paths.some((path) => /(^|\/)(language-server|languageserver|lsp)\//i.test(path)) &&
    routes === 0 &&
    apis === 0
  ) {
    add('devtools', 9, 'language server files');
  } else if (
    paths.some((path) => /(^|\/)(eslint|prettier|stylelint|biome)\.config\./i.test(path)) &&
    routes === 0 &&
    apis === 0 &&
    components === 0 &&
    !paths.some((path) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(path))
  ) {
    add('devtools', 8, 'formatter or linter config');
  }
  if (
    paths.some((path) =>
      /(^|\/)(hugo\.(toml|ya?ml|json)|config\.toml|_config\.yml|\.eleventy\.js|eleventy\.config\.)/i.test(
        path,
      ),
    ) ||
    (paths.some((path) => path === 'content/_index.md' || path.startsWith('content/')) &&
      paths.some((path) => /(^|\/)(layouts|themes)\//.test(path)))
  ) {
    add('static-site', 9, 'static site config');
  }
  if (
    countExt(files, ['.geojson', '.shp', '.gpkg', '.kml', '.tif', '.tiff']) > 0 ||
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(gdal|rasterio|geopandas|leaflet|mapbox|ol)$/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(qgis|gis|geo)\//i.test(path))
  ) {
    add('gis', 9, 'geospatial files');
  }
  if (
    paths.some(
      (path) => /\.(nf|smk)$/i.test(path) || /(^|\/)(nextflow\.config|Snakefile)$/.test(path),
    ) ||
    paths.some((path) => /(^|\/)(bioconductor|workflows\/.*(rna|dna|genome))/i.test(path))
  ) {
    add('bio', 10, 'pipeline or bioinformatics files');
  }
  if (
    paths.some((path) => /(^|\/)(mlflow|feast|bentoml|seldon)\b/i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(mlflow|feast|bentoml|seldon|kserve)/i.test(name)),
    )
  ) {
    add('mlops', 9, 'model tracking or serving files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) => /modelcontextprotocol|@modelcontextprotocol/i.test(name)),
    ) ||
    paths.some((path) => /(^|\/)mcp[-_/]/i.test(path) || path === 'mcp.json')
  ) {
    add('mcp', 10, 'MCP server files');
  }
  if (
    paths.some(
      (path) =>
        /(^|\/)(argocd|flux-system|clusters)\//i.test(path) ||
        /(^|\/)(application\.ya?ml|gotk-components\.ya?ml)$/i.test(path),
    )
  ) {
    add('gitops', 9, 'GitOps cluster files');
  }
  if (
    paths.some((path) => /(^|\/)(src\/backend|storage\/btree|wal)\//i.test(path)) &&
    paths.some((path) => /(^|\/)(parser|planner|executor)\//i.test(path))
  ) {
    add('database', 9, 'database engine sources');
  }
  if (
    paths.some((path) => /(^|\/)(src\/editor|editor\/buffer|keymap)/i.test(path)) &&
    routes === 0
  ) {
    add('editor', 8, 'editor sources');
  }
  if (
    paths.some((path) =>
      /(^|\/)(fabric\.mod\.json|pack\.mcmeta|mods\.toml|metadata\.json)$/i.test(path),
    )
  ) {
    add('mod', 10, 'game mod metadata');
  }
  if (
    paths.some((path) => path === '_quarto.yml' || path.endsWith('.tex') || path === 'book.toml') &&
    docs + countExt(files, ['.tex', '.qmd', '.md']) >= 3
  ) {
    add('book', 8, 'book or thesis sources');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) => /^(stripe|braintree|adyen|paypal)/i.test(name)),
    ) ||
    paths.some((path) => /(^|\/)(ledger|payments?|checkout)\//i.test(path))
  ) {
    add('payments', 8, 'payment or ledger files');
  }
  if (
    paths.some((path) => /(^|\/)(oidc|oauth2?|sso)\//i.test(path)) &&
    (apis > 0 || paths.some((path) => /(authorize|token|jwks)/i.test(path)))
  ) {
    add('identity', 8, 'identity or OAuth files');
  }
  if (
    paths.some((path) => /(^|\/)(lessons?|exercises?|curriculum)\//i.test(path)) &&
    docs + paths.filter((path) => /(lesson|exercise)/i.test(path)).length >= 3
  ) {
    add('course', 8, 'lessons or exercises');
  }
  const dataFiles = files.filter((file) => file.role === 'data' || file.role === 'asset').length;
  if (dataFiles >= 4 && dataFiles >= code.length && routes === 0 && apis === 0) {
    add('dataset', 8, `${dataFiles} data files`);
  }
  if (
    paths.some((path) => /\.(scl|awl|st|lad)$/i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /opcua|node-opcua|modbus/i.test(name)),
    ) ||
    paths.some((path) => /(^|\/)(plc|scada|ladder)\//i.test(path))
  ) {
    add('industrial', 9, 'PLC or SCADA files');
  }
  const serviceRoots = new Set(
    paths
      .filter((path) => /^services\/[^/]+\//.test(path))
      .map((path) => path.split('/')[1])
      .filter(Boolean),
  );
  if (
    serviceRoots.size >= 2 &&
    (apis > 0 ||
      paths.some((path) => /(^|\/)(docker-compose|compose)\.ya?ml$/.test(path)) ||
      paths.some((path) =>
        /^services\/[^/]+\/(Dockerfile|package\.json|go\.mod|Cargo\.toml)$/.test(path),
      ))
  ) {
    add('microservices', 10, `${serviceRoots.size} services`);
  }
  if (
    paths.some((path) => /(^|\/)(extract|transform|load|etl)\//i.test(path)) ||
    paths.some((path) => /(^|\/)(extract|transform|load)[-_.]/i.test(path.split('/').pop() ?? ''))
  ) {
    add('etl', notebooks > 0 || schemas > 0 ? 9 : 8, 'extract, transform, or load files');
  }
  if (
    routes === 0 &&
    components < 3 &&
    (files.some((file) =>
      file.externalImports.some((name) =>
        /^(amqplib|amqp|kafkajs|nats|bullmq|bull|bee-queue|celery|sidekiq|rq)$/i.test(name),
      ),
    ) ||
      paths.some((path) => /(^|\/)(queues?|brokers?|consumers?)\//i.test(path)))
  ) {
    add('queue', 9, 'queue, broker, or consumer files');
  }

  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(chromadb|pinecone|weaviate|qdrant|lancedb|faiss|pgvector|@pinecone-database)/i.test(
          name,
        ),
      ),
    ) ||
    paths.some((path) => /(^|\/)(retriev|embedd|vector|rag)\//i.test(path))
  ) {
    add('rag', 11, 'retrieval or vector files');
  }
  if (
    paths.some((path) => /(^|\/)(evals?|benchmarks?|leaderboard)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(deepeval|ragas|promptfoo|lm-eval)/i.test(name)),
    )
  ) {
    add('eval', 10, 'eval or benchmark files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(scrapy|beautifulsoup4|playwright|puppeteer|cheerio|selenium)$/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(spiders?|crawlers?|scrapers?)\//i.test(path))
  ) {
    add('crawler', 10, 'crawler or scraper files');
  }
  if (
    paths.some((path) => /(^|\/)(admin|backoffice|internal[-_]?tools?)\//i.test(path)) &&
    (routes > 0 || components > 0)
  ) {
    add('dashboard', 9, 'admin or dashboard files');
  }
  if (
    paths.some((path) => /(^|\/)(ledger|journal|accounts?|bookkeep)/i.test(path)) &&
    !files.some((file) => file.externalImports.some((name) => /^(stripe|braintree)/i.test(name)))
  ) {
    add('ledger', 9, 'ledger or accounting files');
  }
  if (
    paths.some((path) => /\.(dcm|dicom)$/i.test(path)) ||
    paths.some((path) => /(^|\/)(fhir|ehr|hl7|dicom|patient)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(fhir|hl7|dcmjs|pydicom)/i.test(name)),
    )
  ) {
    add('healthcare', 11, 'healthcare or clinical files');
  }
  if (
    paths.some((path) => /(^|\/)(xr|openxr|webxr)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(@react-three\/xr|aframe|webxr|@babylonjs\/core)$/i.test(name),
      ),
    )
  ) {
    add('xr', 10, 'XR or immersive files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(opencv|cv2|torchvision|detectron2|ultralytics|mediapipe)$/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(vision|detect|segment)\//i.test(path))
  ) {
    add('vision', 10, 'computer vision files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(whisper|openai-whisper|speechbrain|torchaudio|vosk|coqui)/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(asr|tts|speech|voice)\//i.test(path))
  ) {
    add('speech', 10, 'speech or voice files');
  }
  if (
    paths.some((path) => /(^|\/)(service[-_]?worker|sw)\.[cm]?[jt]s$/.test(path)) &&
    paths.some((path) => /(^|\/)(manifest\.webmanifest|site\.webmanifest)$/.test(path))
  ) {
    add('pwa', 10, 'service worker and web manifest');
  }
  if (
    paths.some((path) => /(^|\/)(language-server|languageserver|lsp)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /vscode-languageserver|tower-lsp|pygls/i.test(name)),
    )
  ) {
    add('lsp', 11, 'language server files');
  }
  if (
    paths.some((path) => /(^|\/)(src\/rules|lint\/rules|eslint-plugin)/i.test(path)) ||
    (paths.some((path) => /(^|\/)(eslint|prettier|ruff|biome)/i.test(path)) &&
      routes === 0 &&
      apis === 0 &&
      paths.some((path) => /^(src\/)?(index|cli|bin)\./.test(path)))
  ) {
    add('linter', 10, 'lint or format rules');
  }
  if (
    paths.some((path) => /(^|\/)(serve|inference|predictor)\.(py|ts|go)$/i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(vllm|torchserve|tritonclient|bentoml)/i.test(name)),
    )
  ) {
    add('serving', 10, 'model serving files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) => /^(streamlit|gradio|dash|panel|shiny)$/i.test(name)),
    )
  ) {
    add('dataapp', 10, 'data app files');
  }
  if (
    paths.some((path) => /(^|\/)paper\.(tex|md|qmd)$/i.test(path)) ||
    (countExt(files, ['.bib']) >= 1 && countExt(files, ['.tex', '.qmd', '.md']) >= 2)
  ) {
    add('research', 10, 'paper or research sources');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /^(matrix-js-sdk|@slack\/bolt|botbuilder|telegraf)$/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(rooms?|messages?|inbox)\//i.test(path) && apis + routes > 0)
  ) {
    add('chat', 9, 'chat or messaging files');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) => /^(livekit|mediasoup|simple-peer|werift)$/i.test(name)),
    ) ||
    paths.some((path) => /(^|\/)(sfu|webrtc|signaling)\//i.test(path))
  ) {
    add('webrtc', 10, 'realtime media files');
  }
  if (
    countExt(files, ['.cu', '.cuh', '.cl']) > 0 ||
    paths.some((path) => /(^|\/)(cuda|kernels?|opencl)\//i.test(path))
  ) {
    add('gpu', 11, 'GPU kernel files');
  }
  if (
    paths.some((path) => /(^|\/)(slurm|mpi|sbatch)\b/i.test(path)) ||
    files.some((file) => file.externalImports.some((name) => /^(mpi4py|horovod)$/i.test(name)))
  ) {
    add('hpc', 10, 'cluster or MPI files');
  }
  if (
    paths.some((path) => /(^|\/)(tickets?|helpdesk|crm|inbox)\//i.test(path)) &&
    (apis > 0 || routes > 0)
  ) {
    add('crm', 9, 'CRM or helpdesk files');
  }
  if (
    paths.some((path) => /(^|\/)(pos|till|register|receipt)\//i.test(path)) ||
    files.some((file) => file.externalImports.some((name) => /^(square|sumup)/i.test(name)))
  ) {
    add('pos', 9, 'point of sale files');
  }
  if (paths.some((path) => /(^|\/)(fleet|dispatch|routing|warehouse|shipment)\//i.test(path))) {
    add('logistics', 9, 'fleet or logistics files');
  }
  if (
    paths.some((path) => /(^|\/)(consent|privacy|dsr|retention)\//i.test(path)) &&
    routes + apis > 0
  ) {
    add('privacy', 9, 'consent or privacy files');
  }
  if (
    paths.some((path) => /(^|\/)(slo|error[-_]?budget|runbooks?|incidents?)\//i.test(path)) ||
    paths.some((path) => /(^|\/)(slo|runbook).*\.(md|ya?ml)$/i.test(path))
  ) {
    add('sre', 9, 'SLO or runbook files');
  }
  if (
    paths.some((path) => /(^|\/)(listings?|sellers?|buyers?|marketplace)\//i.test(path)) &&
    (routes > 0 || apis > 0)
  ) {
    add('marketplace', 10, 'marketplace files');
  }
  if (
    paths.some((path) => /(^|\/)(feed|follows?|timeline)\//i.test(path)) &&
    (routes > 0 || apis > 0)
  ) {
    add('social', 9, 'social feed files');
  }
  if (
    paths.some((path) => /(^|\/)(mailers?|smtp|imap|inbox|mailbox)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(nodemailer|sendgrid|mailgun|postmark)/i.test(name)),
    )
  ) {
    add('email', 10, 'email files');
  }
  if (
    paths.some((path) => /(^|\/)(notifications?|push|sms|webhooks?)\//i.test(path)) &&
    (apis > 0 || paths.some((path) => /(fcm|apns|twilio)/i.test(path)))
  ) {
    add('notify', 9, 'notification files');
  }
  if (
    paths.some((path) => /(^|\/)(courses?|lessons?|enroll|curriculum|lms)\//i.test(path)) &&
    (routes > 0 || apis > 0)
  ) {
    add('lms', 9, 'learning platform files');
  }
  if (
    paths.some(
      (path) => path === 'ProjectSettings/ProjectVersion.txt' || path.startsWith('Assets/'),
    ) &&
    paths.some((path) => path.startsWith('ProjectSettings/') || path.endsWith('.unity'))
  ) {
    add('unity', 12, 'Unity project files');
  }
  if (paths.some((path) => path === 'project.godot')) {
    add('godot', 12, 'Godot project files');
  }
  if (paths.some((path) => path.endsWith('.uproject') || path.startsWith('Source/'))) {
    if (paths.some((path) => path.endsWith('.uproject'))) add('unreal', 12, 'Unreal project files');
  }
  if (
    paths.some((path) => path === 'ansible.cfg' || /(^|\/)playbooks?\//i.test(path)) ||
    paths.some((path) => /(^|\/)roles\/.+\/tasks\//i.test(path))
  ) {
    add('ansible', 11, 'Ansible files');
  }
  if (paths.some((path) => path === 'Chart.yaml' || /(^|\/)charts\/.+\/Chart\.yaml$/.test(path))) {
    add('helm', 11, 'Helm chart files');
  }
  if (
    paths.some((path) => /(^|\/)(wallet|keystore|mnemonic|seed)\//i.test(path)) ||
    files.some((file) =>
      file.externalImports.some((name) => /^(ethers|web3|viem|bitcoinjs)/i.test(name)),
    )
  ) {
    add('wallet', 10, 'wallet files');
  }
  if (paths.some((path) => /(^|\/)(recommend|ranker|ranking|candidates?)\//i.test(path))) {
    add('recommend', 9, 'recommendation files');
  }
  if (paths.some((path) => /(^|\/)(campaigns?|adsets?|impressions?|creatives?)\//i.test(path))) {
    add('ads', 9, 'ads files');
  }
  if (
    paths.some((path) => /(^|\/)(bookings?|reservations?|availability)\//i.test(path)) &&
    (routes > 0 || apis > 0)
  ) {
    add('booking', 9, 'booking files');
  }
  if (paths.some((path) => /(^|\/)(policies|claims?|underwrit|premiums?)\//i.test(path))) {
    add('insurance', 9, 'insurance files');
  }
  if (
    paths.some((path) => /(^|\/)(interpreter|vm|bytecode|eval)\//i.test(path)) &&
    paths.some((path) => /(lex|parse|opcode|runtime)/i.test(path))
  ) {
    add('interpreter', 10, 'interpreter or VM files');
  }
  const terraformFiles = countExt(files, ['.tf', '.tfvars']);
  if (terraformFiles >= 2 || paths.some((path) => path.endsWith('.tf.json'))) {
    add('terraform', 12, `${Math.max(terraformFiles, 1)} Terraform files`);
  }
  if (
    paths.some((path) => /(^|\/)kustomization\.ya?ml$/.test(path)) ||
    paths.filter((path) => /(^|\/)(deployment|service|ingress|statefulset).*\.ya?ml$/i.test(path))
      .length >= 2
  ) {
    add('kubernetes', 11, 'Kubernetes manifests');
  }
  if (
    paths.some(
      (path) =>
        /\.liquid$/i.test(path) ||
        /(^|\/)(config\/settings_schema\.json|shopify\.theme)/i.test(path),
    )
  ) {
    add('shopify', 11, 'Shopify theme files');
  }
  if (hasStack(stack, ['laravel']) || paths.includes('artisan')) {
    add('laravel', 12, 'Laravel');
  }
  if (
    hasStack(stack, ['rails']) ||
    (paths.includes('config/routes.rb') && paths.some((path) => /(^|\/)Gemfile$/.test(path)))
  ) {
    add('rails', 12, 'Rails');
  }
  if (
    hasStack(stack, ['django']) ||
    (paths.includes('manage.py') && paths.some((path) => /(^|\/)settings\.py$/.test(path)))
  ) {
    add('django', 12, 'Django');
  }

  if (
    hasStack(stack, ['platformio']) ||
    firmware > 0 ||
    paths.some((path) => /(^|\/)(platformio\.ini|sdkconfig|Kconfig)$/.test(path))
  ) {
    add('embedded', 10, firmware > 0 ? `${firmware} firmware sketches` : 'embedded project files');
  }

  const extensionManifest = paths.some((path) => /(^|\/)manifest\.json$/.test(path));
  if (
    extensionManifest &&
    paths.some((path) => /(^|\/)(background|content|popup|service[-_]?worker)\./i.test(path))
  ) {
    add('extension', 10, 'browser extension manifest');
  }
  if (
    hasStack(stack, ['vscode']) ||
    paths.some((path) => /(^|\/)(plugin\.xml|wp-plugin\.php)$/.test(path))
  ) {
    add('plugin', 9, 'plugin manifest');
  }
  if (
    hasStack(stack, ['wordpress', 'drupal']) ||
    paths.some(
      (path) =>
        /(^|\/)(wp-config\.php|wp-content)\b/.test(path) ||
        (path === 'style.css' && paths.some((item) => /(^|\/)functions\.php$/.test(item))),
    )
  ) {
    add('cms', 9, 'CMS or theme files');
  }
  if (
    countExt(files, ['.sol', '.vy']) > 0 ||
    paths.some((path) =>
      /(^|\/)(foundry\.toml|hardhat\.config\.[cm]?[jt]s|truffle-config\.js)$/.test(path),
    )
  ) {
    add('chain', 10, 'smart-contract files');
  }
  if (
    hasStack(stack, ['discord', 'telegram', 'slack-bolt']) ||
    paths.some(
      (path) =>
        !/\.(md|mdx|txt)$/i.test(path) &&
        /(^|\/)(bot|discord|telegram)([-_.]|$)/i.test(path.split('/').pop() ?? ''),
    )
  ) {
    add('bot', 8, 'bot entry files');
  }

  const cliHints = paths.filter(
    (path) => /(^|\/)(cmd|bin|cli)\//.test(path) || /(^|\/)main\.(go|rs|py)$/.test(path),
  ).length;
  if (cliHints > 0 && routes === 0 && components === 0) add('cli', 6, 'command entry points');
  if (paths.includes('go.mod') && routes === 0 && apis === 0 && components === 0) {
    if (paths.some((path) => path.startsWith('cmd/'))) add('cli', 7, 'Go commands');
    else add('library', 6, 'Go module');
  }
  if (paths.includes('Cargo.toml') && routes === 0 && components === 0) {
    if (paths.includes('src/main.rs') && !paths.includes('src/lib.rs')) {
      add('cli', 6, 'Rust binary');
    } else if (paths.includes('src/lib.rs')) {
      add('library', 6, 'Rust crate');
    }
  }

  const packageEntry = paths.some(
    (path) => /^(src\/)?(index|lib|mod)\.[^.]+$/.test(path) || path === 'src/lib.rs',
  );
  if (packageEntry && routes === 0 && apis === 0 && components < 3) {
    add('library', 6, 'package entry file');
  }

  if (
    paths.some((path) =>
      /(^|\/)(mkdocs\.yml|docusaurus\.config\.[jt]s|book\.toml|vitepress\/config\.[jt]s)$/.test(
        path,
      ),
    )
  ) {
    add('docs', 8, 'documentation site');
  }
  if (docs > code.length && docs >= 4) add('docs', 7, `${docs} documentation files`);
  if (
    paths.some((path) => path === 'go.work' || path === 'lerna.json') ||
    (paths.includes('Cargo.toml') && paths.some((path) => path.startsWith('crates/')))
  ) {
    add('monorepo', 6, 'workspace config');
  }
  if (routes > 0 && !serverFramework) add(apis > 0 ? 'web-app' : 'website', 3);
  if (apis > 0 && routes === 0) add('api', 3);
  if (serverFramework && routes > 0 && backendLines > frontendLines) {
    add('api', 4, 'backend holds most of the code');
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  let kind: AtlasProjectKind = ranked[0]?.[0] ?? 'mixed';
  const best = ranked[0]?.[1] ?? 0;
  const second = ranked[1]?.[1] ?? 0;
  if (best < 3) kind = code.length === 0 && docs > 0 ? 'docs' : 'mixed';
  // A workspace is a facet of the product inside it, unless the workspace itself is the project.
  if (kind === 'monorepo') {
    const product = ranked.find(([candidate, score]) => candidate !== 'monorepo' && score >= 8);
    if (product) kind = product[0];
  }
  // A docs site or demo app does not hide a more specific product such as a design system or SDK.
  const generic = new Set<AtlasProjectKind>([
    'website',
    'web-app',
    'api',
    'library',
    'monorepo',
    'mixed',
  ]);
  if (generic.has(kind)) {
    const specific = ranked.find(
      ([candidate, score]) => !generic.has(candidate) && candidate !== 'docs' && score >= 9,
    );
    if (specific) kind = specific[0];
  }

  const facets = ranked
    .filter(([candidate, score]) => candidate !== kind && score >= 5)
    .map(([candidate]) => candidate)
    .slice(0, 3);

  const confidence: AtlasProjectProfile['confidence'] =
    best >= 8 && best - second >= 3 ? 'high' : best >= 5 ? 'medium' : 'low';

  const frameworks = stack.filter((item) => item.category === 'framework').map((item) => item.name);
  const languages = stack.filter((item) => item.category === 'language').map((item) => item.name);
  const built = [...frameworks, ...languages].slice(0, 3).join(', ');
  const entries = detectEntries(files, stack, paths, kind);
  const capabilities = detectCapabilities(files, stack, paths, entries);
  const facetText =
    facets.length > 0
      ? ` Also reads as ${facets.map((item) => KIND_LABEL[item].toLowerCase()).join(', ')}.`
      : '';
  const entryText =
    entries.length > 0
      ? ` Reached through ${entries.map((entry) => ENTRY_LABEL[entry]).join(', ')}.`
      : '';
  const summary = `${KIND_LABEL[kind]}${built ? ` built with ${built}` : ''}.${facetText}${entryText}`;

  return {
    kind,
    label: KIND_LABEL[kind],
    summary,
    signals: signals.slice(0, 6),
    facets,
    entries,
    confidence,
    capabilities,
  };
}

function detectCapabilities(
  files: readonly AtlasFile[],
  stack: readonly AtlasStackItem[],
  paths: readonly string[],
  entries: readonly AtlasEntryStyle[],
): AtlasCapability[] {
  const capabilities: AtlasCapability[] = [];
  const add = (capability: AtlasCapability) => {
    if (!capabilities.includes(capability)) capabilities.push(capability);
  };
  if (entries.includes('ui')) add('ui');
  if (entries.includes('http')) add('http');
  if (entries.includes('cli')) add('cli');
  if (entries.includes('events')) add('jobs');
  if (roleCount(files, ['schema', 'data']) > 0) add('data');
  if (files.some((file) => /(auth|login|session|oauth|permission|rbac|guard)/i.test(file.path))) {
    add('auth');
  }
  const languages = new Set(
    files
      .map((file) => file.ext)
      .filter((ext) =>
        [
          '.ts',
          '.tsx',
          '.js',
          '.py',
          '.go',
          '.rs',
          '.rb',
          '.php',
          '.java',
          '.kt',
          '.cs',
          '.sql',
        ].includes(ext),
      ),
  );
  if (languages.size > 1) add('polyglot');
  if (
    paths.some(
      (path) =>
        /(^|\/)(generated|__generated__)\//i.test(path) || /\.(generated|g|pb)\./i.test(path),
    )
  ) {
    add('generated');
  }
  if (paths.some((path) => /(migrat|alembic|flyway|liquibase)/i.test(path))) add('migrations');
  if (
    hasStack(stack, ['pytorch', 'tensorflow', 'sklearn']) ||
    paths.some((path) => /\.(pt|pth|onnx|safetensors)$/i.test(path))
  ) {
    add('models');
  }
  if (entries.includes('device')) add('hardware');
  if (paths.some((path) => /(openapi|swagger)\.(json|ya?ml)$|\.proto$|\.graphql$/i.test(path))) {
    add('contracts');
  }
  if (
    paths.some((path) => /(^|\/)(\.env|secrets?|credentials?|vault)\b/i.test(path)) ||
    files.some((file) => /(secret|credential|token|password)/i.test(file.path))
  ) {
    add('secrets');
  }
  if (
    paths.some((path) => /(^|\/)(examples?|samples?|demos?|playground)\//i.test(path)) ||
    paths.some((path) => /\.stories\.[cm]?[jt]sx?$/.test(path))
  ) {
    add('examples');
  }
  if (
    paths.some((path) => /(user|profile|email|phone|pii|consent|privacy|patient)/i.test(path)) ||
    files.some((file) => /(email|phone|ssn|passport)/i.test(file.exportsList.join(' ')))
  ) {
    add('privacy');
  }
  if (
    paths.some((path) => /(event|topic|queue|webhook|consumer|producer|pubsub)/i.test(path)) ||
    entries.includes('events')
  ) {
    add('events');
  }
  if (paths.some((path) => /(cache|ttl|redis|cdn|memo)/i.test(path))) add('cache');
  if (paths.some((path) => /(flag|feature[-_]?toggle|experiment|rollout)/i.test(path))) {
    add('flags');
  }
  if (paths.some((path) => /(^|\/)(locales?|i18n|lang|translations?)\//i.test(path))) add('i18n');
  if (
    files.some((file) => file.role === 'test') ||
    paths.some((path) => /(eslint|prettier|tsconfig|mypy|ruff)/i.test(path))
  ) {
    add('quality');
  }
  if (paths.some((path) => /(approv|review|admin|manual|runbook|oncall)/i.test(path))) {
    add('human');
  }
  if (
    paths.some((path) => /(service[-_]?worker|offline|indexeddb|sqlite)/i.test(path)) ||
    hasStack(stack, ['flutter', 'react-native', 'electron'])
  ) {
    add('offline');
  }
  if (
    countExt(files, ['.cu', '.cuh']) > 0 ||
    paths.some((path) => /(cuda|shader|webgpu|kernel)/i.test(path))
  ) {
    add('gpu');
  }
  if (paths.some((path) => /(tenant|workspace|org[-_]?id|multi[-_]?tenant)/i.test(path))) {
    add('tenancy');
  }
  if (
    paths.some((path) => /(payment|invoice|ledger|billing|checkout|price|currency)/i.test(path)) ||
    hasStack(stack, ['stripe'])
  ) {
    add('money');
  }
  if (
    paths.some((path) =>
      /(^|\/)(license|licence|notice|audit|retention|gdpr|hipaa|soc2)/i.test(path),
    )
  ) {
    add('compliance');
  }
  if (
    files.some((file) =>
      file.externalImports.some((name) =>
        /(stripe|sendgrid|twilio|openai|sentry|auth0|shopify|firebase|aws-sdk)/i.test(name),
      ),
    ) ||
    paths.some((path) => /(^|\/)(integrations?|vendors?)\//i.test(path))
  ) {
    add('integrations');
  }
  if (
    paths.some((path) => /(cron|schedule|sidekiq|celery|worker|queue|job)/i.test(path)) ||
    entries.includes('events')
  ) {
    add('schedule');
  }
  return capabilities;
}

export function profileOf(manifest: AtlasManifest): AtlasProjectProfile {
  return manifest.insights?.profile ?? detectProjectProfile(manifest.files, manifest.stack);
}

function kindRecommendations(kind: AtlasProjectKind): AtlasPerspectiveId[] {
  switch (kind) {
    case 'api':
      return ['brief', 'plan', 'journey', 'trust', 'observe'];
    case 'website':
    case 'web-app':
      return ['brief', 'plan', 'surface', 'journey', 'proof'];
    case 'library':
      return ['brief', 'plan', 'contracts', 'seams', 'proof'];
    case 'cli':
      return ['brief', 'plan', 'local', 'journey', 'proof'];
    case 'mobile':
    case 'desktop':
      return ['brief', 'plan', 'surface', 'state', 'journey'];
    case 'game':
      return ['brief', 'plan', 'runtime', 'state', 'concurrency'];
    case 'data':
      return ['brief', 'plan', 'data', 'runtime', 'state'];
    case 'ml':
      return ['brief', 'plan', 'state', 'cost', 'proof'];
    case 'science':
      return ['brief', 'plan', 'data', 'words', 'proof'];
    case 'infra':
      return ['brief', 'plan', 'ship', 'control', 'cost'];
    case 'monorepo':
      return ['brief', 'plan', 'boundaries', 'seams', 'build'];
    case 'embedded':
    case 'robotics':
    case 'hardware':
    case 'kernel':
      return ['brief', 'plan', 'runtime', 'outside', 'control'];
    case 'extension':
    case 'plugin':
      return ['brief', 'plan', 'surface', 'contracts', 'trust'];
    case 'cms':
    case 'commerce':
      return ['brief', 'plan', 'surface', 'control', 'proof'];
    case 'chain':
      return ['brief', 'plan', 'contracts', 'trust', 'proof'];
    case 'bot':
    case 'streaming':
      return ['brief', 'plan', 'runtime', 'outside', 'failure'];
    case 'serverless':
      return ['brief', 'plan', 'runtime', 'cost', 'observe'];
    case 'compiler':
      return ['brief', 'plan', 'shape', 'journey', 'proof'];
    case 'automation':
      return ['brief', 'plan', 'runtime', 'time', 'failure'];
    case 'agent':
      return ['brief', 'plan', 'runtime', 'trust', 'state'];
    case 'realtime':
      return ['brief', 'plan', 'runtime', 'concurrency', 'observe'];
    case 'media':
      return ['brief', 'plan', 'shape', 'runtime', 'cost'];
    case 'wasm':
      return ['brief', 'plan', 'build', 'contracts', 'proof'];
    case 'operator':
      return ['brief', 'plan', 'runtime', 'observe', 'control'];
    case 'simulation':
      return ['brief', 'plan', 'runtime', 'state', 'proof'];
    case 'analytics':
      return ['brief', 'plan', 'data', 'words', 'proof'];
    case 'search':
      return ['brief', 'plan', 'data', 'runtime', 'outside'];
    case 'notebook':
      return ['brief', 'plan', 'data', 'questions', 'proof'];
    case 'design-system':
      return ['brief', 'plan', 'contracts', 'surface', 'proof'];
    case 'sdk':
      return ['brief', 'plan', 'contracts', 'dependencies', 'proof'];
    case 'iot':
    case 'home':
      return ['brief', 'plan', 'runtime', 'actors', 'trust'];
    case 'graphics':
    case 'audio':
      return ['brief', 'plan', 'shape', 'runtime', 'build'];
    case 'pcb':
    case 'cad':
      return ['brief', 'plan', 'shape', 'build', 'unknown'];
    case 'action':
      return ['brief', 'plan', 'runtime', 'environments', 'trust'];
    case 'protocol':
      return ['brief', 'plan', 'contracts', 'actors', 'proof'];
    case 'proxy':
      return ['brief', 'plan', 'trust', 'observe', 'environments'];
    case 'observability':
      return ['brief', 'plan', 'observe', 'data', 'environments'];
    case 'nix':
      return ['brief', 'plan', 'build', 'environments', 'dependencies'];
    case 'workflow':
      return ['brief', 'plan', 'runtime', 'recovery', 'time'];
    case 'devtools':
      return ['brief', 'plan', 'contracts', 'generated', 'proof'];
    case 'static-site':
    case 'book':
    case 'course':
      return ['brief', 'plan', 'shape', 'start', 'generated'];
    case 'gis':
    case 'bio':
    case 'dataset':
      return ['brief', 'plan', 'lineage', 'data', 'proof'];
    case 'mlops':
      return ['brief', 'plan', 'lineage', 'cost', 'environments'];
    case 'mcp':
      return ['brief', 'plan', 'contracts', 'permissions', 'hotpath'];
    case 'gitops':
      return ['brief', 'plan', 'environments', 'recovery', 'ship'];
    case 'database':
      return ['brief', 'plan', 'lineage', 'lifecycle', 'recovery'];
    case 'editor':
      return ['brief', 'plan', 'hotpath', 'state', 'proof'];
    case 'mod':
      return ['brief', 'plan', 'shape', 'runtime', 'handoffs'];
    case 'payments':
      return ['brief', 'plan', 'permissions', 'lifecycle', 'trust'];
    case 'identity':
      return ['brief', 'plan', 'permissions', 'trust', 'hotpath'];
    case 'industrial':
      return ['brief', 'plan', 'runtime', 'actors', 'recovery'];
    case 'microservices':
      return ['brief', 'plan', 'boundaries', 'ownership', 'observe'];
    case 'etl':
      return ['brief', 'plan', 'lineage', 'recovery', 'proof'];
    case 'queue':
      return ['brief', 'plan', 'runtime', 'failure', 'recovery'];
    case 'rag':
      return ['purpose', 'plan', 'lineage', 'quality', 'trust'];
    case 'eval':
      return ['purpose', 'plan', 'quality', 'proof', 'tension'];
    case 'crawler':
      return ['purpose', 'plan', 'runtime', 'outside', 'privacy'];
    case 'dashboard':
      return ['purpose', 'plan', 'surface', 'permissions', 'change'];
    case 'ledger':
      return ['purpose', 'plan', 'lifecycle', 'privacy', 'recovery'];
    case 'healthcare':
      return ['purpose', 'plan', 'privacy', 'permissions', 'trust'];
    case 'xr':
    case 'vision':
    case 'speech':
      return ['purpose', 'plan', 'runtime', 'hotpath', 'quality'];
    case 'pwa':
      return ['purpose', 'plan', 'surface', 'state', 'recovery'];
    case 'lsp':
    case 'linter':
      return ['purpose', 'plan', 'contracts', 'compat', 'proof'];
    case 'serving':
      return ['purpose', 'plan', 'hotpath', 'cost', 'observe'];
    case 'dataapp':
      return ['purpose', 'plan', 'data', 'surface', 'proof'];
    case 'research':
      return ['purpose', 'plan', 'proof', 'examples', 'questions'];
    case 'chat':
    case 'webrtc':
      return ['purpose', 'plan', 'runtime', 'events', 'privacy'];
    case 'gpu':
    case 'hpc':
      return ['purpose', 'plan', 'runtime', 'build', 'cost'];
    case 'crm':
      return ['purpose', 'plan', 'lifecycle', 'permissions', 'privacy'];
    case 'pos':
      return ['purpose', 'plan', 'hotpath', 'permissions', 'recovery'];
    case 'logistics':
      return ['purpose', 'plan', 'events', 'state', 'observe'];
    case 'privacy':
      return ['purpose', 'plan', 'privacy', 'permissions', 'human'];
    case 'sre':
      return ['purpose', 'plan', 'runbook', 'observe', 'recovery'];
    case 'marketplace':
    case 'social':
    case 'lms':
    case 'booking':
      return ['purpose', 'plan', 'surface', 'lifecycle', 'permissions'];
    case 'email':
    case 'notify':
      return ['purpose', 'plan', 'events', 'privacy', 'recovery'];
    case 'unity':
    case 'godot':
    case 'unreal':
      return ['purpose', 'plan', 'runtime', 'hotpath', 'state'];
    case 'ansible':
    case 'helm':
      return ['purpose', 'plan', 'topology', 'environments', 'ship'];
    case 'wallet':
      return ['purpose', 'plan', 'trust', 'secrets', 'invariants'];
    case 'recommend':
    case 'ads':
      return ['purpose', 'plan', 'lineage', 'performance', 'privacy'];
    case 'insurance':
      return ['purpose', 'plan', 'invariants', 'privacy', 'compliance'];
    case 'interpreter':
      return ['purpose', 'plan', 'shape', 'journey', 'proof'];
    case 'terraform':
    case 'kubernetes':
      return ['purpose', 'plan', 'topology', 'environments', 'firstrun'];
    case 'shopify':
      return ['purpose', 'plan', 'surface', 'money', 'release'];
    case 'laravel':
    case 'rails':
    case 'django':
      return ['purpose', 'plan', 'journey', 'invariants', 'firstrun'];
    case 'docs':
      return ['brief', 'plan', 'shape', 'surface', 'start'];
    default:
      return ['purpose', 'plan', 'layering', 'change', 'questions'];
  }
}

/** The views that answer the first questions for this project. */
export function recommendedPerspectives(
  input: AtlasProjectKind | AtlasProjectProfile,
): AtlasPerspectiveId[] {
  const profile = typeof input === 'string' ? null : input;
  const kind = typeof input === 'string' ? input : input.kind;
  const ordered: AtlasPerspectiveId[] = [];
  const push = (id: AtlasPerspectiveId) => {
    if (!ordered.includes(id)) ordered.push(id);
  };
  push('purpose');
  push('start');
  push('outcome');
  push('layering');
  push('change');
  push('interfaces');
  for (const id of kindRecommendations(kind)) push(id);
  if (profile?.facets?.includes('data') || profile?.facets?.includes('ml')) push('state');
  if (profile?.facets?.includes('infra') || profile?.facets?.includes('serverless')) push('ship');
  if (profile?.facets?.includes('monorepo')) push('boundaries');
  if ((profile?.entries?.length ?? 0) > 1) push('runtime');
  if ((profile?.entries?.length ?? 0) > 1) push('outside');
  if (profile?.confidence === 'low') push('gaps');
  if (profile?.confidence === 'low') push('unknown');
  if (profile?.facets?.includes('agent')) push('trust');
  if (profile?.kind === 'infra' || profile?.facets?.includes('infra')) push('environments');
  if ((profile?.entries?.length ?? 0) > 1) push('actors');
  if (profile?.confidence === 'low') push('questions');
  if (profile?.capabilities?.includes('polyglot')) push('handoffs');
  if (profile?.capabilities?.includes('generated')) push('generated');
  if (profile?.capabilities?.includes('auth')) push('permissions');
  if (profile?.capabilities?.includes('data')) push('lineage');
  if (profile?.capabilities?.includes('migrations')) push('recovery');
  if (profile?.capabilities?.includes('http') || profile?.capabilities?.includes('ui')) {
    push('hotpath');
  }
  if (profile?.capabilities?.includes('contracts')) push('lifecycle');
  if (profile?.capabilities?.includes('secrets')) push('secrets');
  if (profile?.capabilities?.includes('examples')) push('examples');
  if (profile?.facets?.includes('monorepo') || profile?.kind === 'microservices') push('ownership');
  if (profile?.kind === 'library' || profile?.kind === 'sdk' || profile?.kind === 'design-system') {
    push('supply');
    push('examples');
  }
  if (profile?.capabilities?.includes('privacy')) push('privacy');
  if (profile?.capabilities?.includes('quality')) push('quality');
  if (profile?.capabilities?.includes('events')) push('events');
  if (profile?.capabilities?.includes('human')) push('human');
  if (
    profile?.capabilities?.includes('cache') ||
    profile?.capabilities?.includes('flags') ||
    profile?.capabilities?.includes('i18n')
  ) {
    push('config');
  }
  if (profile?.kind === 'sre' || profile?.facets?.includes('infra')) push('runbook');
  if (profile?.confidence === 'low' || profile?.kind === 'mixed') push('tension');
  if (profile?.kind === 'library' || profile?.kind === 'sdk' || profile?.kind === 'protocol') {
    push('compat');
  }
  if (profile?.capabilities?.includes('polyglot')) push('coupling');
  if (
    profile?.capabilities?.includes('secrets') ||
    profile?.capabilities?.includes('flags') ||
    profile?.kind === 'infra'
  ) {
    push('assumptions');
  }
  if (profile?.confidence === 'low' || profile?.kind === 'mixed' || profile?.kind === 'monorepo') {
    push('decisions');
  }
  if (
    profile?.kind === 'microservices' ||
    profile?.kind === 'infra' ||
    profile?.kind === 'helm' ||
    profile?.kind === 'ansible' ||
    profile?.facets?.includes('infra') ||
    profile?.capabilities?.includes('jobs')
  ) {
    push('topology');
  }
  if (profile?.capabilities?.includes('contracts') || profile?.capabilities?.includes('data')) {
    push('invariants');
  }
  if (
    profile?.capabilities?.includes('cache') ||
    profile?.capabilities?.includes('gpu') ||
    profile?.kind === 'gpu' ||
    profile?.kind === 'hpc' ||
    profile?.kind === 'serving'
  ) {
    push('performance');
  }
  if (profile?.capabilities?.includes('migrations') || profile?.capabilities?.includes('flags')) {
    push('evolution');
  }
  if (profile?.kind === 'library' || profile?.kind === 'sdk' || profile?.confidence === 'low') {
    push('workshop');
  }
  if (profile?.capabilities?.includes('i18n')) push('locale');
  if (profile?.capabilities?.includes('tenancy')) push('tenancy');
  if (profile?.capabilities?.includes('compliance') || profile?.capabilities?.includes('privacy')) {
    push('compliance');
  }
  if (profile?.capabilities?.includes('ui') || profile?.capabilities?.includes('http')) {
    push('feedback');
  }
  if (profile?.capabilities?.includes('money')) {
    push('invariants');
    push('money');
  }
  if (profile?.capabilities?.includes('integrations')) push('integrations');
  if (profile?.capabilities?.includes('schedule') || profile?.capabilities?.includes('jobs')) {
    push('schedule');
  }
  if (profile?.capabilities?.includes('offline') || profile?.entries?.includes('device')) {
    push('sync');
  }
  if (
    profile?.capabilities?.includes('hardware') ||
    profile?.entries?.includes('device') ||
    profile?.kind === 'mobile' ||
    profile?.kind === 'embedded'
  ) {
    push('device');
  }
  if (
    profile?.kind === 'library' ||
    profile?.kind === 'sdk' ||
    profile?.kind === 'design-system' ||
    profile?.kind === 'cli'
  ) {
    push('release');
  }
  if (
    profile?.kind === 'healthcare' ||
    profile?.kind === 'robotics' ||
    profile?.kind === 'industrial' ||
    profile?.kind === 'embedded'
  ) {
    push('safety');
  }
  if (
    profile?.kind === 'ml' ||
    profile?.kind === 'eval' ||
    profile?.kind === 'research' ||
    profile?.facets?.includes('ml')
  ) {
    push('experiment');
  }
  if (profile?.confidence === 'low' || profile?.kind === 'mixed') push('promise');
  push('firstrun');
  return ordered.slice(0, 16);
}
