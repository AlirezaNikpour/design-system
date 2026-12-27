import type { AtlasView } from './store';

export type ViewReading = {
  /** What this view is for, in one or two plain sentences. */
  what: string;
  /** What the shapes, colors, numbers, and lines mean. */
  look: string;
  steps: [string, string, string];
};

const PLATFORM =
  'Each platform is a group of files. The name is the group, and the number is how many files are in it. A line means files in one group import files in another.';

function perspective(what: string, look: string, steps: [string, string, string]): ViewReading {
  return { what, look: `${look} ${PLATFORM}`, steps };
}

/** Plain-language reading for every map and perspective. */
export const VIEW_READINGS: Record<AtlasView, ViewReading> = {
  galaxy: {
    what: 'Galaxy shows every file in the project as a glass bead, and how those files import each other.',
    look: 'Color is the job a file does. A line means one file imports another. Beads that sit together usually live in the same folder. A folder label shows the folder name and how many files it holds.',
    steps: [
      'Read the folder labels to see how the project is grouped.',
      'Click a bead to inspect that file, its imports, and what uses it.',
      'Open Views when you want one question answered, such as Purpose or Plan.',
    ],
  },
  tree: {
    what: 'Tree shows the same folders and files as the project tree, laid out in 3D.',
    look: 'A flat token is a folder. A round bead is a file. A line connects a folder to what it contains. The number on a folder is how many items it holds.',
    steps: [
      'Click a folder to open it and see the files inside.',
      'Use Folders only for a large project, or Show files when you want the leaves.',
      'Switch to Galaxy when you want imports between files, not the folder shape.',
    ],
  },
  flow: {
    what: 'New here? Open Project tour to follow one example through the files.',
    look: 'Read left to right. Each column groups files by their job. A dot is a file. Lines show references between groups, not the order in which the app runs.',
    steps: [
      'Follow a line to see which files work together.',
      'Click a layer, or use the layer chips, to see what it does and which files it holds.',
      'Open a runtime flow chip when you want one path, such as a request or a job.',
    ],
  },
  shape: perspective(
    'Shape answers what this project is made of: the main kinds of files and how they sit together.',
    'Platforms group files by the kind of project Atlas thinks this is.',
    [
      'Read the platform names to see the main parts of this project.',
      'Click a platform to focus those files.',
      'Open a file to see what it imports and what uses it.',
    ],
  ),
  systems: perspective(
    'Systems shows the parts of the project and how those parts connect.',
    'Each platform is one system, such as an app, a package, or a service.',
    [
      'Read the platform names to see the systems Atlas found.',
      'Follow a line to see which system imports another.',
      'Click a system, then a file, to inspect that part.',
    ],
  ),
  surface: perspective(
    'Surface shows where people, clients, or other packages first reach the project.',
    'Platforms group the doors into the project: pages, commands, APIs, and public exports.',
    [
      'Start with the platforms that name an entry, page, or public door.',
      'Click a platform to see the files a caller would hit first.',
      'Follow a line inward to see what that door uses.',
    ],
  ),
  journey: perspective(
    'Journey shows how work moves from an entry, through logic, to data and checks.',
    'Platforms are stages of that path, in the order work usually travels.',
    [
      'Read the platforms from the entry toward data and checks.',
      'Follow the lines to see how one stage reaches the next.',
      'Click a stage to inspect the files on that step.',
    ],
  ),
  contracts: perspective(
    'Contracts shows the handlers, pages, schemas, and exports that other code depends on.',
    'Platforms group the promises this project makes to callers.',
    [
      'Read the platform names to see which contracts exist.',
      'Click a platform to see the files that define that contract.',
      'Open a file to see who imports it.',
    ],
  ),
  boundaries: perspective(
    'Boundaries shows packages and folders, and the imports that cross from one to another.',
    'Each platform is a package or folder boundary.',
    [
      'Read the platform names to see the boundaries.',
      'A line that crosses platforms is an import from one boundary to another.',
      'Click a platform to inspect the files inside it.',
    ],
  ),
  gravity: perspective(
    'Gravity shows what the rest of the project leans on.',
    'Platforms group files by how much other files depend on them.',
    [
      'Start with the platform that holds the files others import most.',
      'Click that platform to see the load-bearing files.',
      'Open a file to see what depends on it.',
    ],
  ),
  data: perspective(
    'Data shows schemas, models, notebooks, and other structured data files.',
    'Platforms group the places this project defines or stores data.',
    [
      'Read the platform names to see where data lives.',
      'Click a platform to see those files.',
      'Follow a line to see which code reads or writes that data.',
    ],
  ),
  risk: perspective(
    'Risk shows hotspots, import cycles, and entry files that have no obvious guard.',
    'Platforms group the places a change or a missing check is most likely to hurt.',
    [
      'Read the platform names to see which risks Atlas found.',
      'Click a platform to see the files in that risk.',
      'Open a file before you change it, and check what imports it.',
    ],
  ),
  proof: perspective(
    'Proof shows tests, and the parts of the project those tests do not obviously reach.',
    'Platforms separate tested files from files with no obvious test.',
    [
      'Read the platform names to see what is covered and what is not.',
      'Click the untested platform if you want the gaps.',
      'Open a file to see its path and neighbors.',
    ],
  ),
  ship: {
    what: 'Ship shows how the team can check, package and run this app.',
    look: 'Each platform groups related instructions. A line means a job or service refers to a file on another platform. Missing lines mean Atlas could not confirm a link.',
    steps: [
      'Start with the jobs the team can run automatically.',
      'Click a platform to see those files.',
      'Open a file to read how this project is shipped.',
    ],
  },
  start: perspective(
    'Start gives a reading order for someone new to the project.',
    'Platforms are steps in that reading order, from the first files to open toward the rest.',
    [
      'Begin with the first platform.',
      'Open a file on that platform before moving to the next.',
      'Use the later platforms after the entry files make sense.',
    ],
  ),
  outside: perspective(
    'Outside shows network, storage, jobs, hosts, secrets, and packages this project reaches.',
    'Platforms group the things that live outside the project’s own source.',
    [
      'Read the platform names to see what this project talks to.',
      'Click a platform to see the files that reach it.',
      'Open a file to see where that outside call is made.',
    ],
  ),
  impact: perspective(
    'Impact shows how far a change can walk through imports.',
    'Platforms group files by how far a change in them can spread.',
    [
      'Start with the platform closest to the file you might edit.',
      'Follow the lines to see what else that change can reach.',
      'Click a platform to inspect the files on that step.',
    ],
  ),
  gaps: perspective(
    'Gaps shows what this kind of project usually has, and what is missing here.',
    'Platforms group the expected pieces that are present, thin, or absent.',
    [
      'Read the platform names to see what Atlas expected.',
      'Click a thin or missing platform to see what it looked for.',
      'Open a related file if one exists, or treat the gap as a question.',
    ],
  ),
  languages: perspective(
    'Languages shows the languages in the project and the files that join them.',
    'Each platform is one language, or a file that connects two languages.',
    [
      'Read the platform names to see which languages are present.',
      'Click a platform to see the files in that language.',
      'Look for a joining platform if work crosses from one language to another.',
    ],
  ),
  orphans: perspective(
    'Loose files are files that nothing imports and that are not an entry.',
    'Platforms group those unused files by folder or kind.',
    [
      'Read the platform names to see where loose files sit.',
      'Click a platform to see the files.',
      'Open a file to confirm whether it is unused, generated, or an entry Atlas missed.',
    ],
  ),
  brief: perspective(
    'Brief answers three questions: what this project is, where to start, and what a change hits.',
    'Platforms group the files for those three questions.',
    [
      'Read the platform names in order: what it is, where to start, what a change hits.',
      'Click a platform to see the files for that question.',
      'Open a file to inspect it.',
    ],
  ),
  runtime: perspective(
    'Runtime shows startup, the live path, background work, and cleanup.',
    'Platforms are phases of a running process.',
    [
      'Read the platforms from startup toward the live path and cleanup.',
      'Click a phase to see the files that run then.',
      'Follow a line to see what that phase calls.',
    ],
  ),
  state: perspective(
    'State shows where the project keeps memory, saved data, and files.',
    'Platforms group the places state is held.',
    [
      'Read the platform names to see memory, saved data, and files.',
      'Click a platform to see the files that hold that state.',
      'Follow a line to see which code reads or writes it.',
    ],
  ),
  control: perspective(
    'Control shows config, environment, flags, and permission checks.',
    'Platforms group the files that decide how the project behaves.',
    [
      'Read the platform names to see config, flags, and permission.',
      'Click a platform to see those files.',
      'Open a file before you change a setting or a guard.',
    ],
  ),
  failure: perspective(
    'Failure shows error paths, retries, and guards.',
    'Platforms group the files that handle something going wrong.',
    [
      'Read the platform names to see errors, retries, and guards.',
      'Click a platform to see those files.',
      'Open a file to see what it catches or retries.',
    ],
  ),
  local: perspective(
    'Local shows how to run and check this project on a machine.',
    'Platforms group install, start, and check files.',
    [
      'Read the platform names to see install, start, and check.',
      'Click a platform to see the files for that step.',
      'Open a script or config file to see the command.',
    ],
  ),
  words: perspective(
    'Words shows the names this project uses across folders and exports.',
    'Platforms group files that share the project’s own names.',
    [
      'Read the platform names to see the vocabulary Atlas found.',
      'Click a platform to see the files that use that name.',
      'Open a file to see where the name is defined or exported.',
    ],
  ),
  seams: perspective(
    'Seams shows cycles, shortcuts, and imports that cross a boundary.',
    'Platforms group the places the structure is tightly joined or crossed.',
    [
      'Read the platform names to see cycles, shortcuts, and crossings.',
      'Click a platform to see the files involved.',
      'Follow a line to see the import that makes the seam.',
    ],
  ),
  plan: perspective(
    'Plan suggests what to read, change, prove, guard, and ship next.',
    'Platforms are the next actions, in a practical order.',
    [
      'Read the platforms as a sequence of next steps.',
      'Click a platform to see the files for that step.',
      'Open a file and inspect it before you change it.',
    ],
  ),
  trust: perspective(
    'Trust shows untrusted input, secrets, network, writes, and execution.',
    'Platforms group the places the project accepts or acts on something it did not create.',
    [
      'Read the platform names to see input, secrets, network, writes, and execution.',
      'Click a platform to see those files.',
      'Open a file to see what it trusts and what it checks.',
    ],
  ),
  observe: perspective(
    'Observe shows logs, metrics, traces, health, and alerts.',
    'Platforms group the files that report what the running project is doing.',
    [
      'Read the platform names to see logs, metrics, health, and alerts.',
      'Click a platform to see those files.',
      'Open a file to see what it records.',
    ],
  ),
  concurrency: perspective(
    'Concurrency shows workers, locks, queues, and async boundaries.',
    'Platforms group the files that run work at the same time.',
    [
      'Read the platform names to see workers, locks, queues, and async work.',
      'Click a platform to see those files.',
      'Follow a line to see what starts or waits on that work.',
    ],
  ),
  build: perspective(
    'Build shows compile, generate, package, and the scripts that do it.',
    'Platforms group the files that turn source into a build output.',
    [
      'Read the platform names to see compile, generate, and package.',
      'Click a platform to see those files.',
      'Open a script to see the build command.',
    ],
  ),
  time: perspective(
    'Time shows schedules, timeouts, caches, and rate limits.',
    'Platforms group the files that wait, expire, or run on a clock.',
    [
      'Read the platform names to see schedules, timeouts, caches, and limits.',
      'Click a platform to see those files.',
      'Open a file to see the delay or schedule it sets.',
    ],
  ),
  cost: perspective(
    'Cost shows cloud, models, paid APIs, and stored data.',
    'Platforms group the files that can create a bill.',
    [
      'Read the platform names to see cloud, models, paid APIs, and storage.',
      'Click a platform to see those files.',
      'Open a file to see what it calls or stores.',
    ],
  ),
  unknown: perspective(
    'Unknown shows files Atlas could not read or classify.',
    'Platforms group those files by why they stayed unclear.',
    [
      'Read the platform names to see why a file is unknown.',
      'Click a platform to see those files.',
      'Open a file to inspect it yourself.',
    ],
  ),
  actors: perspective(
    'Actors shows the people, services, devices, jobs, and packages that reach this project.',
    'Platforms group those callers.',
    [
      'Read the platform names to see who or what reaches the project.',
      'Click a platform to see the files that caller uses.',
      'Open a file to see the door that caller comes through.',
    ],
  ),
  environments: perspective(
    'Environments shows local, CI, preview, production, and shared config.',
    'Platforms group files by the environment they belong to.',
    [
      'Read the platform names to see each environment.',
      'Click a platform to see the files for that environment.',
      'Open a file to see which settings it holds.',
    ],
  ),
  dependencies: perspective(
    'Dependencies shows outside packages grouped by the job they do.',
    'Platforms group packages by purpose, such as UI, data, or tooling.',
    [
      'Read the platform names to see the jobs those packages do.',
      'Click a platform to see the files that import them.',
      'Open a file to see which package it uses.',
    ],
  ),
  questions: perspective(
    'Questions shows what the files cannot tell a planner.',
    'Platforms group the open questions Atlas could not answer from the files alone.',
    [
      'Read the platform names as questions, not as finished answers.',
      'Click a platform to see the files that raised it.',
      'Open a file, or ask someone who knows the project.',
    ],
  ),
  handoffs: perspective(
    'Handoffs shows where one language, runtime, or process hands work to another.',
    'Platforms group those crossing points.',
    [
      'Read the platform names to see where work changes hands.',
      'Click a platform to see the files on that handoff.',
      'Follow a line to see what is passed across.',
    ],
  ),
  generated: perspective(
    'Generated separates handwritten source from generated or machine-written files.',
    'Platforms group files by whether a person or a tool wrote them.',
    [
      'Read the platform names to see handwritten and generated files.',
      'Click the generated platform before you edit a file there.',
      'Open a file to see its path and what imports it.',
    ],
  ),
  lifecycle: perspective(
    'Lifecycle shows create, read, update, delete, and archive.',
    'Platforms group files by the data action they perform.',
    [
      'Read the platform names to see create, read, update, delete, and archive.',
      'Click a platform to see those files.',
      'Open a file to see which records it touches.',
    ],
  ),
  permissions: perspective(
    'Permissions shows who may act, and the files that decide it.',
    'Platforms group roles, checks, and the actions they guard.',
    [
      'Read the platform names to see who may act and where that is checked.',
      'Click a platform to see those files.',
      'Open a file to see the check it performs.',
    ],
  ),
  lineage: perspective(
    'Lineage shows where data enters, how it changes, and where it lands.',
    'Platforms are steps in that path.',
    [
      'Read the platforms from entry, through change, to where data lands.',
      'Follow the lines to see how data moves.',
      'Click a platform to inspect the files on that step.',
    ],
  ),
  recovery: perspective(
    'Recovery shows migrations, backups, rollbacks, and replay.',
    'Platforms group the files used when something must be restored or undone.',
    [
      'Read the platform names to see migrate, backup, rollback, and replay.',
      'Click a platform to see those files.',
      'Open a file to see how recovery is done.',
    ],
  ),
  hotpath: perspective(
    'Hot path separates the live request, frame, or command from setup and background work.',
    'Platforms group files by whether they run on the live path.',
    [
      'Start with the live-path platform.',
      'Click it to see the files that run for each request or frame.',
      'Use the other platforms for setup and background work.',
    ],
  ),
  secrets: perspective(
    'Secrets shows where credentials enter, and which files read them.',
    'Platforms group secret sources and the files that consume them.',
    [
      'Read the platform names to see where secrets enter and who reads them.',
      'Click a platform to see those files.',
      'Open a file to see the secret name, not a secret value.',
    ],
  ),
  ownership: perspective(
    'Ownership shows packages, apps, and the files that say who owns them.',
    'Platforms group owned parts of the project.',
    [
      'Read the platform names to see the owned parts.',
      'Click a platform to see those files.',
      'Open an ownership or package file to see who is named.',
    ],
  ),
  supply: perspective(
    'Supply shows lockfiles, vendored code, and files that call outside packages.',
    'Platforms group the supply chain of this project.',
    [
      'Read the platform names to see lockfiles, vendored code, and callers.',
      'Click a platform to see those files.',
      'Open a file to see which outside package it brings in.',
    ],
  ),
  examples: perspective(
    'Examples shows examples, stories, fixtures, and guides that teach the project.',
    'Platforms group the teaching files.',
    [
      'Read the platform names to see examples, stories, fixtures, and guides.',
      'Click a platform to see those files.',
      'Open a file to learn the project from a worked case.',
    ],
  ),
  purpose: perspective(
    'Purpose shows what job this project claims to do, from the docs, the entry files, and the public names.',
    'Platforms separate the stated purpose, the job the code does, the public names, and how the project explains itself.',
    [
      'Start with Stated purpose to see the README and package description.',
      'Then open The job it does to see the entry files.',
      'Use Public names and How it explains itself to see what callers and docs are told.',
    ],
  ),
  change: perspective(
    'Change shows what is load-bearing, and what is safer to edit.',
    'Platforms separate files many others depend on from files that are easier to change.',
    [
      'Read the platform names to see load-bearing and safer files.',
      'Click a platform to see those files.',
      'Open a file and check what imports it before you edit.',
    ],
  ),
  coupling: perspective(
    'Coupling shows hubs and imports that bind many parts together.',
    'Platforms group the files that tie the project together.',
    [
      'Start with the hub platform.',
      'Click it to see the files many others import.',
      'Follow a line to see what is bound to that hub.',
    ],
  ),
  privacy: perspective(
    'Privacy shows personal data, tracking, and consent.',
    'Platforms group the files that collect, store, or send personal data.',
    [
      'Read the platform names to see personal data, tracking, and consent.',
      'Click a platform to see those files.',
      'Open a file to see what personal data it touches.',
    ],
  ),
  quality: perspective(
    'Quality shows tests, types, lint, and CI.',
    'Platforms group the checks that judge a change.',
    [
      'Read the platform names to see tests, types, lint, and CI.',
      'Click a platform to see those files.',
      'Open a file to see what that check covers.',
    ],
  ),
  runbook: perspective(
    'Runbook shows health, logs, deploy, and backup.',
    'Platforms group the files an operator uses when the project is running.',
    [
      'Read the platform names to see health, logs, deploy, and backup.',
      'Click a platform to see those files.',
      'Open a file to see the operator step it supports.',
    ],
  ),
  events: perspective(
    'Events shows messages, topics, webhooks, and handlers.',
    'Platforms group the files that send or receive events.',
    [
      'Read the platform names to see messages, topics, webhooks, and handlers.',
      'Click a platform to see those files.',
      'Follow a line to see which handler receives an event.',
    ],
  ),
  layering: perspective(
    'Layering shows presentation, application, domain, data, and infrastructure.',
    'Platforms are those layers, from the screen or command down to storage.',
    [
      'Read the platforms from presentation toward data and infrastructure.',
      'Follow a line to see which layer imports another.',
      'Click a layer to inspect its files.',
    ],
  ),
  tension: perspective(
    'Tension shows where docs, tests, entries, and source do not line up.',
    'Platforms group the mismatches Atlas found.',
    [
      'Read the platform names to see which parts disagree.',
      'Click a platform to see the files involved.',
      'Open those files and compare what they claim.',
    ],
  ),
  config: perspective(
    'Config shows environment, settings, flags, and cache.',
    'Platforms group the files that configure the project.',
    [
      'Read the platform names to see environment, settings, flags, and cache.',
      'Click a platform to see those files.',
      'Open a file to see the setting it defines.',
    ],
  ),
  human: perspective(
    'Human shows approvals, admin actions, and other steps a person must take.',
    'Platforms group the files that wait on a person.',
    [
      'Read the platform names to see approvals, admin actions, and other human steps.',
      'Click a platform to see those files.',
      'Open a file to see the step a person must take.',
    ],
  ),
  compat: perspective(
    'Compat shows versions, deprecations, and the public surface.',
    'Platforms group the files that affect callers when the project changes.',
    [
      'Read the platform names to see versions, deprecations, and the public surface.',
      'Click a platform to see those files.',
      'Open a file to see what callers depend on.',
    ],
  ),
  outcome: perspective(
    'Outcome shows what this project produces, from input to result.',
    'Platforms are steps from the input to the result.',
    [
      'Read the platforms from input toward the result.',
      'Follow the lines to see how the result is produced.',
      'Click a platform to inspect the files on that step.',
    ],
  ),
  interfaces: perspective(
    'Interfaces shows every door in and out of the project.',
    'Platforms group pages, APIs, commands, files, and other doors.',
    [
      'Read the platform names to see each kind of door.',
      'Click a platform to see those files.',
      'Open a file to see what comes in or goes out.',
    ],
  ),
  assumptions: perspective(
    'Assumptions shows the environment, secrets, hosts, packages, and hardware this project expects.',
    'Platforms group those expectations.',
    [
      'Read the platform names to see what the project assumes is present.',
      'Click a platform to see the files that assume it.',
      'Open a file to see the host, secret, or package it expects.',
    ],
  ),
  decisions: perspective(
    'Decisions shows language, framework, store, look, and ship choices.',
    'Platforms group the files that record those choices.',
    [
      'Read the platform names to see language, framework, store, look, and ship.',
      'Click a platform to see the files for that choice.',
      'Open a file to see the choice it records.',
    ],
  ),
  topology: perspective(
    'Topology shows processes, services, workers, browsers, and devices.',
    'Platforms group the places this project runs.',
    [
      'Read the platform names to see each process, service, worker, browser, or device.',
      'Click a platform to see the files that run there.',
      'Follow a line to see how those places talk.',
    ],
  ),
  invariants: perspective(
    'Invariants shows types, schemas, validation, and rules that must stay true.',
    'Platforms group the files that enforce those rules.',
    [
      'Read the platform names to see types, schemas, validation, and rules.',
      'Click a platform to see those files.',
      'Open a file to see the rule it checks.',
    ],
  ),
  performance: perspective(
    'Performance shows caches, indexes, batches, hot loops, and device work.',
    'Platforms group the files that affect speed or resource use.',
    [
      'Read the platform names to see caches, indexes, batches, and hot work.',
      'Click a platform to see those files.',
      'Open a file to see the expensive path.',
    ],
  ),
  evolution: perspective(
    'Evolution shows migrations, flags, deprecations, and version notes.',
    'Platforms group the files that record how the project changes over time.',
    [
      'Read the platform names to see migrations, flags, deprecations, and notes.',
      'Click a platform to see those files.',
      'Open a file to see what changed or what is going away.',
    ],
  ),
  workshop: perspective(
    'Workshop shows scripts, generators, formatters, and local setup.',
    'Platforms group the tools used while working on the project.',
    [
      'Read the platform names to see scripts, generators, formatters, and setup.',
      'Click a platform to see those files.',
      'Open a file to see the local command.',
    ],
  ),
  locale: perspective(
    'Locale shows languages, regions, timezones, and currency.',
    'Platforms group the files that adapt the project to a place or language.',
    [
      'Read the platform names to see language, region, timezone, and currency.',
      'Click a platform to see those files.',
      'Open a file to see the locale it handles.',
    ],
  ),
  tenancy: perspective(
    'Tenancy shows how customers, orgs, and workspaces stay apart.',
    'Platforms group the files that separate one tenant from another.',
    [
      'Read the platform names to see customers, orgs, and workspaces.',
      'Click a platform to see those files.',
      'Open a file to see how a tenant is chosen or checked.',
    ],
  ),
  compliance: perspective(
    'Compliance shows licenses, audit logs, retention, and policy.',
    'Platforms group the files that record rules the project must follow.',
    [
      'Read the platform names to see licenses, audit, retention, and policy.',
      'Click a platform to see those files.',
      'Open a file to see the rule it records.',
    ],
  ),
  feedback: perspective(
    'Feedback shows waiting, empty, error, and success states.',
    'Platforms group the files that tell a person what just happened.',
    [
      'Read the platform names to see waiting, empty, error, and success.',
      'Click a platform to see those files.',
      'Open a file to see the state it shows.',
    ],
  ),
  promise: perspective(
    'Promise shows what the project claims, and the surface that delivers it.',
    'Platforms separate the claim from the files that carry it out.',
    [
      'Start with the platform that states the claim.',
      'Then open the platform that delivers it.',
      'Compare the two if the claim and the surface do not match.',
    ],
  ),
  firstrun: perspective(
    'First run shows install, start, and the check that the project runs.',
    'Platforms are those three steps.',
    [
      'Read the platforms in order: install, start, then check.',
      'Click a platform to see the files for that step.',
      'Open a file to see the command.',
    ],
  ),
  integrations: perspective(
    'Integrations shows outside services this project calls while it runs.',
    'Platforms group those services.',
    [
      'Read the platform names to see which outside services are called.',
      'Click a platform to see the files that call it.',
      'Open a file to see the call.',
    ],
  ),
  release: perspective(
    'Release shows how a change becomes a version other people can take.',
    'Platforms group version, changelog, tag, and publish files.',
    [
      'Read the platform names to see version, notes, and publish.',
      'Click a platform to see those files.',
      'Open a file to see how a release is made.',
    ],
  ),
  schedule: perspective(
    'Schedule shows clocks, queues, frames, and work that starts without a click.',
    'Platforms group the files that start work on their own.',
    [
      'Read the platform names to see clocks, queues, frames, and background starts.',
      'Click a platform to see those files.',
      'Open a file to see what starts the work.',
    ],
  ),
  sync: perspective(
    'Sync shows what stays local, what stays remote, and how they meet.',
    'Platforms group local data, remote data, and the files that reconcile them.',
    [
      'Read the platform names to see local, remote, and the meeting point.',
      'Click a platform to see those files.',
      'Follow a line to see how local and remote meet.',
    ],
  ),
  device: perspective(
    'Device shows screens, sensors, radios, and the native shell.',
    'Platforms group the files that talk to a device.',
    [
      'Read the platform names to see screens, sensors, radios, and the native shell.',
      'Click a platform to see those files.',
      'Open a file to see the device feature it uses.',
    ],
  ),
  money: perspective(
    'Money shows prices, payments, ledgers, wallets, refunds, and tax.',
    'Platforms group the files that move or record money.',
    [
      'Read the platform names to see price, payment, ledger, wallet, refund, and tax.',
      'Click a platform to see those files.',
      'Open a file to see the money step it performs.',
    ],
  ),
  safety: perspective(
    'Safety shows what can hurt a person, a device, or a regulated record.',
    'Platforms group the files that touch those risks.',
    [
      'Read the platform names to see the safety areas Atlas found.',
      'Click a platform to see those files.',
      'Open a file to see the risk and the guard around it.',
    ],
  ),
  experiment: perspective(
    'Experiment shows evals, benchmarks, flags, and notebooks that judge a change.',
    'Platforms group the files used to try and measure a change.',
    [
      'Read the platform names to see evals, benchmarks, flags, and notebooks.',
      'Click a platform to see those files.',
      'Open a file to see what it measures.',
    ],
  ),
};

export function readingFor(view: AtlasView): ViewReading {
  return VIEW_READINGS[view];
}
