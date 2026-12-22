import { describe, expect, it } from 'vitest';
import {
  analyzeProject,
  filterCleanManifest,
  isNoisePath,
  type AtlasInputFile,
} from '../src/index.ts';

const SAMPLE_ASSISTANT: AtlasInputFile[] = [
  {
    path: 'pyproject.toml',
    content: '[project]\nname = "local-assistant"\ndependencies = ["fastapi"]\n',
  },
  { path: '.uv-cache/archive-v0/pkg/foo.py', content: 'x = 1\n' },
  { path: 'backups/20261221/backend/api/app.py', content: 'from backend.core import config\n' },
  { path: 'logs/runtime.log', content: 'started\n' },
  { path: 'data/workspace/outputs/clip.wav', content: null },
  { path: 'uv.lock', content: 'version = 1\n' },
  { path: 'backend/core/config.py', content: 'DEBUG = True\n' },
  { path: 'backend/security/path_guard.py', content: 'def guard(p): return p\n' },
  { path: 'backend/approvals/engine.py', content: 'def require_approval(): return True\n' },
  { path: 'backend/services/audit.py', content: 'def record(ev): pass\n' },
  { path: 'backend/services/video.py', content: 'def render(): pass\n' },
  {
    path: 'backend/tools/registry.py',
    content: [
      'from backend.approvals import engine',
      'from backend.security import path_guard',
      'from backend.services import audit',
      'def run_tool(): pass',
    ].join('\n'),
  },
  {
    path: 'backend/tools/unprotected_tool.py',
    content: Array.from({ length: 25 }, (_, i) => `x_${i} = ${i}`).join('\n'),
  },
  {
    path: 'backend/services/conversation.py',
    content: [
      'from backend.core import config',
      'from backend.tools import registry',
      'from backend.services import video',
      ...Array.from({ length: 520 }, (_, i) => `line_${i} = ${i}`),
    ].join('\n'),
  },
  {
    path: 'backend/api/app.py',
    content: [
      'from fastapi import FastAPI',
      'from backend.services import conversation',
      'from backend.security import path_guard',
      'app = FastAPI()',
      '@app.post("/api/chat")',
      'def chat(): return {}',
    ].join('\n'),
  },
  {
    path: 'frontend/pages/app.js',
    content: 'export async function send() { return fetch("/api/chat", { method: "POST" }); }\n',
  },
];

describe('clean filtering, HTTP bridges, and architectural insights', () => {
  it('skips caches, backups, logs, and runtime outputs by default', () => {
    expect(isNoisePath('.uv-cache/archive-v0/pkg/foo.py')).toBe(true);
    expect(isNoisePath('backups/20261221/backend/api/app.py')).toBe(true);
    expect(isNoisePath('data/workspace/outputs/clip.wav')).toBe(true);
    expect(isNoisePath('backend/api/app.py')).toBe(false);

    const manifest = analyzeProject(SAMPLE_ASSISTANT, { now: new Date('2026-01-01T00:00:00Z') });
    const paths = manifest.files.map((f) => f.path);
    expect(paths).not.toContain('.uv-cache/archive-v0/pkg/foo.py');
    expect(paths).not.toContain('backups/20261221/backend/api/app.py');
    expect(paths).not.toContain('logs/runtime.log');
    expect(paths).not.toContain('data/workspace/outputs/clip.wav');
    expect(paths).toContain('backend/api/app.py');
  });

  it('resolves Python `from pkg import submodule` and frontend-to-backend HTTP calls', () => {
    const manifest = analyzeProject(SAMPLE_ASSISTANT);
    const conv = manifest.files.find((f) => f.path === 'backend/services/conversation.py');
    expect(conv?.imports).toContain('backend/services/video.py');
    expect(conv?.imports).toContain('backend/tools/registry.py');

    const httpEdge = manifest.edges.find(
      (e) =>
        e.from === 'frontend/pages/app.js' && e.to === 'backend/api/app.py' && e.kind === 'http',
    );
    expect(httpEdge).toBeDefined();
  });

  it('derives system map, runtime flows, safety overlay, and hotspots', () => {
    const manifest = analyzeProject(SAMPLE_ASSISTANT);
    const insights = manifest.insights!;
    expect(insights.systems.nodes.map((n) => n.id)).toEqual(
      expect.arrayContaining([
        'backend/api',
        'backend/services',
        'backend/tools',
        'frontend/pages',
      ]),
    );
    expect(
      insights.systems.edges.some(
        (e) => e.from === 'frontend/pages' && e.to === 'backend/api' && e.kind === 'http',
      ),
    ).toBe(true);

    expect(insights.runtimeFlows.length).toBeGreaterThan(0);
    expect(insights.runtimeFlows.some((flow) => flow.steps.some((s) => s.safetyGated))).toBe(true);

    expect(insights.safety.guards.map((g) => g.path)).toEqual(
      expect.arrayContaining([
        'backend/security/path_guard.py',
        'backend/approvals/engine.py',
        'backend/services/audit.py',
      ]),
    );
    expect(insights.safety.protectedPaths).toContain('backend/tools/registry.py');
    expect(insights.safety.unprotectedEntries).toContain('backend/tools/unprotected_tool.py');

    const largeHotspot = insights.hotspots.find(
      (h) => h.path === 'backend/services/conversation.py',
    );
    expect(largeHotspot).toBeDefined();
    expect(largeHotspot?.reasons.some((r) => r.includes('consider splitting'))).toBe(true);
  });

  it('cleans pre-exported snapshots that still contain noise files', () => {
    const noisy = analyzeProject(SAMPLE_ASSISTANT, { includeNoise: true });
    expect(noisy.files.some((f) => f.path.startsWith('backups/'))).toBe(true);

    const cleaned = filterCleanManifest(noisy);
    expect(cleaned.files.some((f) => f.path.startsWith('backups/'))).toBe(false);
    expect(cleaned.insights?.noiseCount).toBeGreaterThan(0);
  });

  it('keeps source folders that share a name with runtime folders', () => {
    expect(isNoisePath('src/logs/reader.ts')).toBe(false);
    expect(isNoisePath('app/tmp/store.py')).toBe(false);
    expect(isNoisePath('logs/runtime.log')).toBe(true);
  });

  it('describes only the visible files after noise is removed', () => {
    const noisy = analyzeProject(SAMPLE_ASSISTANT, { includeNoise: true });
    const cleaned = filterCleanManifest(noisy);
    expect(cleaned.story.facts[0]).toContain(`${cleaned.files.length} files scanned`);
    expect(cleaned.folders.find((f) => f.path === '.')?.fileCount).toBe(cleaned.files.length);
    expect(JSON.stringify(cleaned.story)).not.toMatch(/\.uv-cache|backups/);
  });

  it('matches HTTP calls through router prefixes without guessing at partial paths', () => {
    const { edges } = analyzeProject([
      {
        path: 'api/users.py',
        content:
          'router = APIRouter(prefix="/users")\n@router.get("/{user_id}")\ndef one(): pass\n',
      },
      { path: 'api/chat.py', content: '@router.post("/chat")\ndef chat(): pass\n' },
      { path: 'api/app.py', content: 'app.include_router(users.router, prefix="/api")\n' },
      { path: 'web/user.js', content: 'fetch(`${BASE}/api/users/${id}`);\n' },
      { path: 'web/chat.js', content: 'fetch("/api/chat");\n' },
      { path: 'web/other.js', content: 'fetch("/api/chat/history/all");\n' },
    ]);
    expect(edges.filter((e) => e.kind === 'http').map((e) => [e.from, e.to])).toEqual([
      ['web/chat.js', 'api/chat.py'],
      ['web/user.js', 'api/users.py'],
    ]);
  });
});
