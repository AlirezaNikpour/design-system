import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

function readLatestMarkdown(dirPath) {
  if (!fs.existsSync(dirPath)) return '';
  const files = fs.readdirSync(dirPath)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .map((f) => ({ name: f, mtime: fs.statSync(path.join(dirPath, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  if (!files.length) return '';
  return fs.readFileSync(path.join(dirPath, files[0].name), 'utf8');
}

function extractPromptBlock(md) {
  const m = md.match(/```text\r?\n([\s\S]*?)\r?\n```/);
  return m ? m[1].trim() : md.trim();
}

export async function runChatGptBot(bot, rootDir, taskOverride, options = {}) {
  const promptMd = fs.readFileSync(path.join(rootDir, bot.configFile), 'utf8');
  const systemPrompt = extractPromptBlock(promptMd);
  const latestRelease = readLatestMarkdown(path.join(rootDir, 'docs/agents/releases'));
  const latestMetrics = readLatestMarkdown(path.join(rootDir, 'docs/agents/metrics'));
  const task = taskOverride || bot.defaultTask;

  const userMessage = [
    `Task: ${task}`,
    latestRelease ? `\n--- Latest Release Brief ---\n${latestRelease.slice(0, 4000)}` : '',
    latestMetrics ? `\n--- Latest Metrics ---\n${latestMetrics.slice(0, 2000)}` : ''
  ].filter(Boolean).join('\n');

  const outDir = path.join(rootDir, bot.outputDir);
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  // Mode A: Optional OpenAI API if OPENAI_API_KEY is provided
  if (process.env.OPENAI_API_KEY && !options.dryRun) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    console.log(`[${bot.id}] Calling OpenAI API (${model})...`);
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ]
      })
    });
    if (!res.ok) {
      throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content?.trim() || '';
    const outFile = path.join(outDir, `${bot.id}-${stamp}.md`);
    fs.writeFileSync(outFile, content + '\n', 'utf8');
    console.log(`[${bot.id}] Wrote output to ${path.relative(rootDir, outFile)}`);
    return outFile;
  }

  // Mode B: Free ChatGPT web workflow (zero API cost) — build paste-ready bundle & copy to clipboard
  const bundle = [
    `# Paste Into Free ChatGPT (${bot.name})`,
    '',
    '## 1. System Prompt',
    systemPrompt,
    '',
    '## 2. Brief & Task',
    userMessage,
    '',
    '---',
    `Save ChatGPT's reply into: ${bot.outputDir}/${bot.id}-${stamp}.md`
  ].join('\n');

  const bundleFile = path.join(outDir, `_paste-to-chatgpt-${bot.id}.md`);
  if (!options.dryRun) {
    fs.writeFileSync(bundleFile, bundle + '\n', 'utf8');
    try {
      execSync('clip', { input: bundle, stdio: ['pipe', 'ignore', 'ignore'] });
      console.log(`[${bot.id}] Free ChatGPT bundle copied to Windows clipboard & saved to ${path.relative(rootDir, bundleFile)}`);
    } catch {
      console.log(`[${bot.id}] Free ChatGPT bundle saved to ${path.relative(rootDir, bundleFile)}`);
    }
  } else {
    console.log(`[DRY RUN] [${bot.id}] Would write Free ChatGPT paste bundle to ${path.relative(rootDir, bundleFile)}`);
  }
  return bundleFile;
}
