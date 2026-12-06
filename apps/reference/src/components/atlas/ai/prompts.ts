import { ROLE_META, type AtlasFile, type AtlasManifest } from '@agency/atlas';
import type { ChatRequest } from './client';

const MAX_SOURCE_CHARS = 14000;
const MAX_NEIGHBORS = 12;

const SYSTEM = [
  'You are a senior engineer onboarding a teammate to an unfamiliar codebase.',
  'Explain in plain, friendly language. Prefer short paragraphs and bullet points.',
  'Be concrete: name files, functions and data that matter. Do not invent files that were not mentioned.',
  'When asked what to change, give the exact file and the smallest safe edit.',
].join(' ');

function trimSource(source: string) {
  if (source.length <= MAX_SOURCE_CHARS) return source;
  return `${source.slice(0, MAX_SOURCE_CHARS)}\n… [trimmed ${source.length - MAX_SOURCE_CHARS} characters]`;
}

function neighborLines(paths: string[], manifest: AtlasManifest) {
  const byPath = new Map(manifest.files.map((f) => [f.path, f]));
  return paths
    .slice(0, MAX_NEIGHBORS)
    .map((path) => {
      const file = byPath.get(path);
      return `- ${path}${file ? ` (${ROLE_META[file.role].label}): ${file.summary}` : ''}`;
    })
    .join('\n');
}

function projectContext(manifest: AtlasManifest) {
  const stack = manifest.stack.map((s) => s.name).join(', ') || 'unknown';
  const flow = manifest.flow.stages.map((s) => s.label).join(' → ');
  return [
    `Project: ${manifest.projectName} (${manifest.totalFiles} files, ${manifest.totalLines} lines).`,
    `Summary: ${manifest.story.summary}`,
    `Stack: ${stack}.`,
    manifest.deployment?.plan ? `Deployment: ${manifest.deployment.plan}` : '',
    flow ? `Data flow: ${flow}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Builds the exact payload for "Explain with AI"; the same text is shown for consent. */
export function buildExplainRequest(
  file: AtlasFile,
  manifest: AtlasManifest,
  source: string | null,
): ChatRequest {
  const parts = [
    projectContext(manifest),
    '',
    `File: ${file.path}`,
    `Role: ${ROLE_META[file.role].label}${file.route ? ` (URL ${file.route})` : ''}`,
    `Rule-based notes: ${file.explanation}`,
    file.imports.length
      ? `It imports:\n${neighborLines(file.imports, manifest)}`
      : 'It imports nothing inside the project.',
    file.dependents.length
      ? `It is used by:\n${neighborLines(file.dependents, manifest)}`
      : 'Nothing imports it.',
    '',
    source
      ? `Source:\n\`\`\`\n${trimSource(source)}\n\`\`\``
      : 'Source code is not available; explain from the facts above.',
    '',
    'Explain what this file does, how it fits the project, and what someone should know before editing it.',
  ];
  return { system: SYSTEM, messages: [{ role: 'user', content: parts.join('\n') }] };
}

/** Builds the payload for "Ask about this project", optionally scoped to the selected file. */
export function buildAskRequest(
  question: string,
  manifest: AtlasManifest,
  selected: AtlasFile | null,
  history: Array<{ question: string; answer: string }>,
): ChatRequest {
  const context = [
    projectContext(manifest),
    `Start-here files: ${manifest.story.startHere.map((s) => s.path).join(', ') || 'none'}.`,
    `Where to edit: ${manifest.story.editGuide.map((e) => `${e.task} → ${e.path}`).join('; ') || 'n/a'}.`,
    `Most imported: ${manifest.metrics.hotspots
      .slice(0, 6)
      .map((h) => h.path)
      .join(', ')}.`,
    selected ? `\nThe user is looking at ${selected.path}: ${selected.explanation}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const messages: ChatRequest['messages'] = [];
  history.slice(-3).forEach((turn, i) => {
    messages.push({
      role: 'user',
      content: i === 0 ? `${context}\n\nQuestion: ${turn.question}` : turn.question,
    });
    messages.push({ role: 'assistant', content: turn.answer });
  });
  messages.push({
    role: 'user',
    content: messages.length ? question : `${context}\n\nQuestion: ${question}`,
  });
  return { system: SYSTEM, messages };
}

export function describePayload(request: ChatRequest) {
  return [
    `[system]\n${request.system}`,
    ...request.messages.map((m) => `[${m.role}]\n${m.content}`),
  ].join('\n\n');
}
