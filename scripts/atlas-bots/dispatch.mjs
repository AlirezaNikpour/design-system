import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runChatGptBot } from './chatgpt-bot.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'bots.config.json'), 'utf8'));
const statePath = path.join(rootDir, 'docs/agents/state.json');

function loadState() {
  if (!fs.existsSync(statePath)) {
    return { manager: 'Engineering Lead', workspace: '.', updatedAt: null, lastDispatched: null, pendingHandoffs: [], bots: {} };
  }
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function saveState(state) {
  state.workspace = '.';
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

function parseArgs(argv) {
  const args = { status: false, dryRun: false, force: false, bot: null, task: '', model: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--status') args.status = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--force') args.force = true;
    else if (a === '--bot' && argv[i + 1]) args.bot = argv[++i];
    else if (a === '--task' && argv[i + 1]) args.task = argv[++i];
    else if (a === '--model' && argv[i + 1]) args.model = argv[++i];
  }
  return args;
}

function extractNextHandoff(markdown) {
  const toMatch = markdown.match(/\*\*To:\*\*\s*(.+)/i);
  const statusMatch = markdown.match(/\*\*Status:\*\*\s*(.+)/i);
  const actionMatch = markdown.match(/\*\*Next Action:\*\*\s*(.+)/i);
  if (!toMatch && !actionMatch) return null;
  return {
    to: toMatch ? toMatch[1].trim() : null,
    status: statusMatch ? statusMatch[1].trim() : 'Ready',
    nextAction: actionMatch ? actionMatch[1].trim() : null
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const state = loadState();

  if (args.status) {
    console.log(JSON.stringify({
      manager: state.manager,
      updatedAt: state.updatedAt,
      lastDispatched: state.lastDispatched,
      pendingHandoffs: state.pendingHandoffs,
      botCount: config.bots.length,
      bots: config.bots.map((b) => ({
        id: b.id,
        team: b.team,
        runtime: b.runtime,
        model: b.runtime === 'chatgpt' ? 'chatgpt-free' : (b.modelKey === 'strongest' ? (process.env.ATLAS_LEAD_MODEL || 'cursor-strongest-default') : config.models[b.modelKey]),
        lastRun: state.bots[b.id] || null
      }))
    }, null, 2));
    return;
  }

  if (!args.bot) {
    console.error('Manager dispatch requires --bot <bot-id> [--task "<task>"] [--force] [--dry-run] or --status');
    process.exit(1);
  }

  const bot = config.bots.find((b) => b.id === args.bot);
  if (!bot) {
    console.error(`Unknown bot "${args.bot}".`);
    process.exit(1);
  }

  const task = args.task || bot.defaultTask;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  if (bot.runtime === 'chatgpt') {
    const outFile = await runChatGptBot(bot, rootDir, task, { dryRun: args.dryRun });
    const record = {
      botId: bot.id,
      runtime: 'chatgpt',
      status: args.dryRun ? 'dry-run' : 'completed',
      timestamp: new Date().toISOString(),
      task,
      artifact: outFile ? path.relative(rootDir, outFile) : null
    };
    if (!args.dryRun) {
      state.lastDispatched = record;
      state.bots[bot.id] = record;
      saveState(state);
    }
    console.log(JSON.stringify(record, null, 2));
    return;
  }

  const agentConfigMd = fs.readFileSync(path.join(rootDir, bot.configFile), 'utf8');
  const model = args.model
    || (bot.modelKey === 'strongest' ? process.env.ATLAS_LEAD_MODEL || null : config.models[bot.modelKey]);

  const fullPrompt = [
    `You are executing a task dispatched by the Engineering Lead manager as Atlas agent "${bot.id}" (${bot.name}).`,
    'Follow your exact role, allowed tools, and handoff protocol:',
    '',
    agentConfigMd,
    '',
    '---',
    'DISPATCHED TASK:',
    task,
    '',
    'End your response with a Handoff block matching docs/agents/HANDOFF-TEMPLATE.md so the Engineering Lead manager can route the next bot.'
  ].join('\n');

  const cliArgs = ['-p', '--trust', '--workspace', rootDir, '--output-format', 'json'];
  if (model) cliArgs.push('--model', model);
  if (bot.readonly) cliArgs.push('--mode', 'ask');
  else if (args.force) cliArgs.push('--force');
  cliArgs.push(fullPrompt);

  if (args.dryRun) {
    console.log(JSON.stringify({
      botId: bot.id,
      runtime: 'cursor-cli',
      status: 'dry-run',
      model: model || 'cursor-strongest-default',
      readonly: bot.readonly,
      command: `${config.cursorCliBin} -p --trust --workspace "${rootDir}" --output-format json${model ? ` --model ${model}` : ''}${bot.readonly ? ' --mode ask' : args.force ? ' --force' : ''} "<${bot.id} task>"`
    }, null, 2));
    return;
  }

  const res = spawnSync(config.cursorCliBin, cliArgs, {
    cwd: rootDir,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 10 * 1024 * 1024
  });

  if (res.error || res.status !== 0) {
    const errMsg = res.error ? res.error.message : (res.stderr || res.stdout || `exit code ${res.status}`);
    const failRecord = {
      botId: bot.id,
      runtime: 'cursor-cli',
      status: 'failed',
      model: model || 'cursor-strongest-default',
      timestamp: new Date().toISOString(),
      task,
      error: errMsg.trim()
    };
    state.lastDispatched = failRecord;
    state.bots[bot.id] = failRecord;
    saveState(state);
    console.error(JSON.stringify(failRecord, null, 2));
    process.exit(1);
  }

  let parsed = null;
  try {
    parsed = JSON.parse((res.stdout || '').trim());
  } catch {
    parsed = { result: (res.stdout || '').trim() };
  }

  const resultText = parsed.result || '';
  const runsDir = path.join(rootDir, 'docs/agents/runs');
  fs.mkdirSync(runsDir, { recursive: true });
  const mdPath = path.join(runsDir, `${bot.id}-${stamp}.md`);
  const jsonPath = path.join(runsDir, `${bot.id}-${stamp}.json`);

  fs.writeFileSync(mdPath, `# ${bot.name} (${stamp})\n\n${resultText}\n`, 'utf8');
  fs.writeFileSync(jsonPath, JSON.stringify({ botId: bot.id, model: model || 'cursor-strongest-default', task, ...parsed }, null, 2) + '\n', 'utf8');

  if (bot.outputFile) {
    const target = path.join(rootDir, bot.outputFile);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.appendFileSync(target, `\n\n---\n<!-- Dispatched by Engineering Lead ${stamp} -->\n${resultText}\n`, 'utf8');
  }

  const handoff = extractNextHandoff(resultText);
  const record = {
    botId: bot.id,
    runtime: 'cursor-cli',
    status: 'completed',
    model: model || 'cursor-strongest-default',
    durationMs: parsed.duration_ms || null,
    sessionId: parsed.session_id || null,
    timestamp: new Date().toISOString(),
    task,
    artifact: path.relative(rootDir, mdPath),
    handoff
  };

  state.lastDispatched = record;
  state.bots[bot.id] = record;
  if (handoff && handoff.to) {
    state.pendingHandoffs.push({ from: bot.id, ...handoff, artifact: record.artifact, createdAt: record.timestamp });
  }
  saveState(state);

  console.log(JSON.stringify(record, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
