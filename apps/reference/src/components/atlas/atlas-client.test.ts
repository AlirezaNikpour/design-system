import { analyzeProject, type AtlasInputFile } from '@agency/atlas';
import { describe, expect, it } from 'vitest';
import { computeGalaxyLayout } from './layout';
import { fileOrbScale } from './scene/orbs';
import { applyHideNoise, loadSnapshot } from './loader';
import { layoutInputFor } from './pipeline';
import {
  computeFlowLayout,
  computePerspectiveLayout,
  flowStagesFor,
  computeTree2DLayout,
  computeTreeLayout,
} from './scene/layouts';
import { parseSnapshot } from './snapshot';
import { buildIndex, useAtlas } from './store';
import { describeView, startHereViews, viewCatalog, VIEWS } from './viewModes';
import { readableProjectName } from './projectTitle';

const FILES: AtlasInputFile[] = [
  {
    path: 'package.json',
    content: JSON.stringify({ name: 'demo', dependencies: { react: '19' } }),
  },
  { path: 'src/main.tsx', content: "import { App } from './App';\nApp();\n" },
  {
    path: 'src/App.tsx',
    content: "import { Card } from './components/Card';\nexport const App = () => Card();\n",
  },
  {
    path: 'src/components/Card.tsx',
    content: "import './Card.css';\nexport const Card = () => null;\n",
  },
  { path: 'src/components/Card.css', content: '.card { color: red; }\n' },
  { path: 'src/lib/format.ts', content: 'export const format = (n: number) => `${n}`;\n' },
  { path: 'README.md', content: '# Demo\n' },
];

const manifest = analyzeProject(FILES, { projectName: 'demo' });

describe('Atlas client helpers', () => {
  it('indexes folders and their direct children', () => {
    const index = buildIndex(manifest);
    expect(index.files.size).toBe(manifest.files.length);
    expect(index.children.get('.')?.folders).toContain('src');
    expect(index.children.get('src/components')?.files).toEqual(
      expect.arrayContaining(['src/components/Card.tsx', 'src/components/Card.css']),
    );
    expect(index.order.get(manifest.files[0]!.path)).toBe(0);
  });

  it('computes a deterministic, finite galaxy layout', () => {
    const input = layoutInputFor(manifest);
    const a = computeGalaxyLayout(input);
    const b = computeGalaxyLayout(input);
    expect(a).toHaveLength(manifest.files.length * 3);
    expect(Array.from(a).every(Number.isFinite)).toBe(true);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('lays out the expanded tree with the root above its children', () => {
    const index = buildIndex(manifest);
    const nodes = computeTreeLayout(index, new Set(['.', 'src', 'src/components']), 'demo');
    const root = nodes.find((n) => n.parent === null);
    const card = nodes.find((n) => n.path === 'src/components/Card.tsx');
    expect(root).toBeDefined();
    expect(card).toBeDefined();
    expect(card!.position[1]).toBeLessThan(root!.position[1]);
    // Collapsed folders hide their files
    const collapsed = computeTreeLayout(index, new Set(['.']), 'demo');
    expect(collapsed.some((n) => n.path === 'src/components/Card.tsx')).toBe(false);
  });

  it('hides file leaves in compact tree mode', () => {
    const index = buildIndex(manifest);
    const dense = computeTreeLayout(
      index,
      new Set(['.', 'src', 'src/components']),
      'demo',
      'compact',
    );
    expect(dense.some((n) => n.kind === 'file')).toBe(false);
    expect(dense.some((n) => n.kind === 'folder')).toBe(true);
  });

  it('builds a 2D icicle with positive dimensions', () => {
    const index = buildIndex(manifest);
    const map = computeTree2DLayout(
      index,
      new Set(['.', 'src', 'src/components']),
      'demo',
      'files',
    );
    expect(map.width).toBeGreaterThan(0);
    expect(map.height).toBeGreaterThan(0);
    expect(map.nodes.some((n) => n.kind === 'file')).toBe(true);
  });

  it('spaces the files of an open folder so no two tree dots overlap', () => {
    const index = buildIndex(manifest);
    const nodes = computeTreeLayout(index, new Set(['.', 'src', 'src/components']), 'demo');
    const files = nodes.filter((n) => n.kind === 'file');
    expect(files.length).toBeGreaterThan(1);
    let closest = Infinity;
    for (let i = 0; i < files.length; i += 1) {
      for (let j = i + 1; j < files.length; j += 1) {
        const a = files[i]!.position;
        const b = files[j]!.position;
        closest = Math.min(closest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      }
    }
    expect(closest).toBeGreaterThan(1.9);
  });

  it('places every flow stage file in its own lane', () => {
    const { stages } = computeFlowLayout(manifest);
    expect(stages.length).toBe(manifest.flow.stages.length);
    const xs = stages.map((s) => s.x);
    expect(new Set(xs).size).toBe(xs.length);
  });

  it('round-trips snapshots and rejects unrelated JSON', () => {
    const wrapped = JSON.stringify({
      format: 'agency-atlas-snapshot',
      version: 1,
      exportedAt: new Date().toISOString(),
      manifest,
    });
    expect(parseSnapshot(wrapped).projectName).toBe('demo');
    expect(parseSnapshot(JSON.stringify(manifest)).files).toHaveLength(manifest.files.length);
    expect(() => parseSnapshot('{"hello":"world"}')).toThrow();
    expect(() => parseSnapshot('not json')).toThrow();
  });

  it('keeps the GitHub project on a GitHub map and clears it for a local drop', () => {
    useAtlas.getState().setProject({
      manifest,
      origin: 'github',
      positions: null,
      sources: null,
      githubProject: {
        id: '00000000-0000-4000-8000-000000000001',
        fullName: 'acme/app',
        access: 'owner',
        private: true,
      },
    });
    expect(useAtlas.getState().githubProject?.fullName).toBe('acme/app');
    useAtlas
      .getState()
      .setShareTarget({ id: '00000000-0000-4000-8000-000000000001', fullName: 'acme/app' });
    useAtlas.getState().setProject({
      manifest,
      origin: 'drop',
      positions: null,
      sources: {},
    });
    expect(useAtlas.getState().origin).toBe('drop');
    expect(useAtlas.getState().githubProject).toBeNull();
    expect(useAtlas.getState().shareTarget).toBeNull();
  });

  it('opens a snapshot that contains noise files, and re-arranges when they are shown', async () => {
    const noisy = analyzeProject([...FILES, { path: 'backups/old/a.py', content: 'x = 1\n' }], {
      projectName: 'noisy',
      includeNoise: true,
    });
    const { insights: _insights, ...older } = noisy;
    const text = JSON.stringify({
      format: 'agency-atlas-snapshot',
      version: 1,
      exportedAt: noisy.generatedAt,
      manifest: older,
    });
    await loadSnapshot(new File([text], 'noisy.atlas.json'));
    const hidden = useAtlas.getState();
    expect(hidden.status.phase).toBe('ready');
    expect(hidden.manifest?.totalFiles).toBe(FILES.length);
    expect(hidden.positions).toHaveLength(FILES.length * 3);

    await applyHideNoise(false);
    const shown = useAtlas.getState();
    expect(shown.status.phase).toBe('ready');
    expect(shown.positions).toHaveLength((FILES.length + 1) * 3);
    await applyHideNoise(true);
  });

  it('draws the selected traced flow instead of the default layers', () => {
    const traced = analyzeProject([
      { path: 'src/api/chat.ts', content: "import { run } from '../services/run';\nrun();\n" },
      { path: 'src/services/run.ts', content: 'export const run = () => null;\n' },
    ]);
    const flow = traced.insights!.runtimeFlows[0]!;
    const { stages } = computeFlowLayout(traced, flowStagesFor(traced, flow.id));
    expect(stages.map((s) => s.label)).toEqual(flow.steps.map((s) => s.label));
    expect(flowStagesFor(traced, null)).toBe(traced.flow.stages);
  });

  it('lays out a systems perspective with finite positions', () => {
    const layout = computePerspectiveLayout(manifest, 'systems');
    expect(layout.nodes.length).toBeGreaterThan(0);
    expect(layout.mode).toBe(
      layout.nodes.length > 0 && layout.nodes.length > 0 && layout.nodes.length <= 6
        ? 'board'
        : 'islands',
    );
    expect(layout.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const shape = computePerspectiveLayout(manifest, 'shape');
    expect(shape.mode).toBe('layers');
    expect(shape.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    expect(shape.nodes.every((node) => node.labelPosition.every(Number.isFinite))).toBe(true);
    const journey = computePerspectiveLayout(manifest, 'journey');
    expect(journey.mode).toBe(
      journey.nodes.length > 0 && journey.nodes.length <= 6 ? 'board' : 'stages',
    );
    expect(journey.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const start = computePerspectiveLayout(manifest, 'start');
    expect(start.mode).toBe(start.nodes.length > 0 && start.nodes.length <= 6 ? 'board' : 'path');
    expect(start.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const impact = computePerspectiveLayout(manifest, 'impact');
    expect(impact.mode).toBe(
      impact.nodes.length > 0 && impact.nodes.length <= 6 ? 'board' : 'ripple',
    );
    const brief = computePerspectiveLayout(manifest, 'brief');
    expect(brief.mode).toBe('board');
    expect(brief.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const runtime = computePerspectiveLayout(manifest, 'runtime');
    expect(runtime.mode).toBe(
      runtime.nodes.length > 0 && runtime.nodes.length <= 6 ? 'board' : 'clock',
    );
    const seams = computePerspectiveLayout(manifest, 'seams');
    expect(seams.mode).toBe(seams.nodes.length > 0 && seams.nodes.length <= 6 ? 'board' : 'leak');
    const plan = computePerspectiveLayout(manifest, 'plan');
    expect(plan.mode).toBe('plan');
    expect(plan.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const trust = computePerspectiveLayout(manifest, 'trust');
    expect(trust.mode).toBe(trust.nodes.length > 0 && trust.nodes.length <= 6 ? 'board' : 'trust');
    const actors = computePerspectiveLayout(manifest, 'actors');
    expect(actors.mode).toBe(
      actors.nodes.length > 0 && actors.nodes.length <= 6 ? 'board' : 'actors',
    );
    expect(actors.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const questions = computePerspectiveLayout(manifest, 'questions');
    expect(questions.mode).toBe(
      questions.nodes.length > 0 && questions.nodes.length <= 6 ? 'board' : 'ask',
    );
    const handoffs = computePerspectiveLayout(manifest, 'handoffs');
    expect(handoffs.mode).toBe(
      handoffs.nodes.length > 0 && handoffs.nodes.length <= 6 ? 'board' : 'islands',
    );
    const generated = computePerspectiveLayout(manifest, 'generated');
    expect(generated.mode).toBe('strata');
    const hotpath = computePerspectiveLayout(manifest, 'hotpath');
    expect(hotpath.mode).toBe(
      hotpath.nodes.length > 0 && hotpath.nodes.length <= 6 ? 'board' : 'clock',
    );
    const secrets = computePerspectiveLayout(manifest, 'secrets');
    expect(secrets.mode).toBe(
      secrets.nodes.length > 0 && secrets.nodes.length <= 6 ? 'board' : 'trust',
    );
    const ownership = computePerspectiveLayout(manifest, 'ownership');
    expect(ownership.mode).toBe(
      ownership.nodes.length > 0 && ownership.nodes.length <= 6 ? 'board' : 'territories',
    );
    const narrowOwnership = computePerspectiveLayout(manifest, 'ownership', true);
    expect(narrowOwnership.mode).toBe('plan');
    const supply = computePerspectiveLayout(manifest, 'supply');
    expect(supply.mode).toBe(
      supply.nodes.length > 0 && supply.nodes.length <= 6 ? 'board' : 'packs',
    );
    const examples = computePerspectiveLayout(manifest, 'examples');
    expect(examples.mode).toBe(
      examples.nodes.length > 0 && examples.nodes.length <= 6 ? 'board' : 'banks',
    );
    expect(examples.nodes.every((node) => node.radius >= 7.6)).toBe(true);
    const purpose = computePerspectiveLayout(manifest, 'purpose');
    expect(purpose.mode).toBe('board');
    expect(
      purpose.nodes.every((node) => node.labelPosition[0] < node.position[0] - node.radius),
    ).toBe(true);
    const layering = computePerspectiveLayout(manifest, 'layering');
    expect(layering.mode).toBe('layers');
    const change = computePerspectiveLayout(manifest, 'change');
    expect(change.mode).toBe(
      change.nodes.length > 0 && change.nodes.length <= 6 ? 'board' : 'gravity',
    );
    const narrowChange = computePerspectiveLayout(manifest, 'change', true);
    expect(narrowChange.mode).toBe('plan');
    expect(purpose.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const outcome = computePerspectiveLayout(manifest, 'outcome');
    expect(outcome.mode).toBe(
      outcome.nodes.length > 0 && outcome.nodes.length <= 6 ? 'board' : 'pipeline',
    );
    const interfaces = computePerspectiveLayout(manifest, 'interfaces');
    expect(interfaces.mode).toBe(
      interfaces.nodes.length > 0 && interfaces.nodes.length <= 6 ? 'board' : 'banks',
    );
    const assumptions = computePerspectiveLayout(manifest, 'assumptions');
    expect(assumptions.mode).toBe(
      assumptions.nodes.length > 0 && assumptions.nodes.length <= 6 ? 'board' : 'banks',
    );
    const narrowInterfaces = computePerspectiveLayout(manifest, 'interfaces', true);
    expect(narrowInterfaces.mode).toBe('plan');
    const decisions = computePerspectiveLayout(manifest, 'decisions');
    expect(decisions.mode).toBe('board');
    const topology = computePerspectiveLayout(manifest, 'topology');
    expect(topology.mode).toBe(
      topology.nodes.length > 0 && topology.nodes.length <= 6 ? 'board' : 'islands',
    );
    const invariants = computePerspectiveLayout(manifest, 'invariants');
    expect(invariants.mode).toBe('layers');
    const performance = computePerspectiveLayout(manifest, 'performance');
    expect(performance.mode).toBe(
      performance.nodes.length > 0 && performance.nodes.length <= 6 ? 'board' : 'pipeline',
    );
    const workshop = computePerspectiveLayout(manifest, 'workshop');
    expect(workshop.mode).toBe(
      workshop.nodes.length > 0 && workshop.nodes.length <= 6 ? 'board' : 'banks',
    );
    const narrowWorkshop = computePerspectiveLayout(manifest, 'workshop', true);
    expect(narrowWorkshop.mode).toBe('plan');
    const promise = computePerspectiveLayout(manifest, 'promise');
    expect(promise.mode).toBe('board');
    const firstRun = computePerspectiveLayout(manifest, 'firstrun');
    expect(firstRun.mode).toBe(
      firstRun.nodes.length > 0 && firstRun.nodes.length <= 6 ? 'board' : 'path',
    );
    const integrations = computePerspectiveLayout(manifest, 'integrations');
    expect(integrations.mode).toBe(
      integrations.nodes.length > 0 && integrations.nodes.length <= 6 ? 'board' : 'ports',
    );
    const money = computePerspectiveLayout(manifest, 'money');
    expect(money.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const safety = computePerspectiveLayout(manifest, 'safety');
    expect(safety.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    expect(outcome.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    expect(topology.nodes.every((node) => node.position.every(Number.isFinite))).toBe(true);
    const permissions = computePerspectiveLayout(manifest, 'permissions');
    expect(permissions.mode).toBe(
      permissions.nodes.length > 0 && permissions.nodes.length <= 6 ? 'board' : 'trust',
    );
    expect(permissions.nodes.every((node) => node.radius >= 6)).toBe(true);
    const narrowTrust = computePerspectiveLayout(manifest, 'trust', true);
    expect(narrowTrust.mode).toBe('plan');
  });

  it('groups views and explains each map in plain language', () => {
    const catalog = viewCatalog(VIEWS, manifest, true);
    expect(catalog.map((group) => group.label)).toEqual(
      expect.arrayContaining(['Maps', 'Understand', 'How it works']),
    );
    expect(catalog.find((group) => group.family === 'Maps')?.views.map((view) => view.id)).toEqual([
      'flow',
      'galaxy',
      'tree',
    ]);
    const galaxy = describeView('galaxy', manifest);
    expect(galaxy.what).toMatch(/glass bead/i);
    expect(galaxy.look).toMatch(/color/i);
    expect(galaxy.steps.length).toBeGreaterThanOrEqual(3);
    const purpose = describeView('purpose', manifest);
    expect(purpose.familyLabel).toBe('Understand');
    expect(purpose.what).toMatch(/job this project claims/i);
    expect(purpose.look).toMatch(/platform/i);
    expect(purpose.steps[0]).toMatch(/stated purpose/i);
    for (const view of VIEWS) {
      const reading = describeView(view.id, manifest);
      expect(reading.what.length).toBeGreaterThan(24);
      expect(reading.look.length).toBeGreaterThan(24);
      expect(reading.steps).toHaveLength(3);
    }
    expect(startHereViews(manifest, true)[0]).toBe('flow');
    expect(startHereViews(manifest, false)).not.toContain('tree');
  });

  it('shortens GitHub archive titles so the header can stay on one line', () => {
    expect(
      readableProjectName('AlirezaNikpour-jarvis-local-5319f65ec485157f4dac98545aa98639b6480'),
    ).toBe('AlirezaNikpour-jarvis-local');
    expect(
      readableProjectName(
        'AlirezaNikpour-jarvis-local-5319f65ec485157f4dac98545aa98639b6480',
        'AlirezaNikpour/jarvis-local',
      ),
    ).toBe('jarvis-local');
    expect(readableProjectName('design-system')).toBe('design-system');
  });

  it('keeps file orbs in a narrow, readable size range', () => {
    const small = fileOrbScale(4, 0);
    const large = fileOrbScale(4000, 80);
    expect(small).toBeGreaterThanOrEqual(1.18);
    expect(large).toBeLessThanOrEqual(1.62);
    expect(large).toBeGreaterThan(small);
    expect(large / small).toBeLessThan(1.6);
  });
});
