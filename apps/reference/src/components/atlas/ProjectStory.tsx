import { useMemo, type ReactNode } from 'react';
import {
  isNoisePath,
  plannerQuestions,
  recommendedPerspectives,
  type AtlasScript,
  type AtlasStackItem,
} from '@agency/atlas';
import { roleColor } from '../../lib/role-colors';
import { applyHideNoise } from './loader';
import { useAtlas } from './store';
import SystemMap from './SystemMap';
import ProjectTour from './ProjectTour';
import { describeView } from './viewModes';
import styles from './Atlas.module.css';

const STACK_GROUPS: Array<{ id: AtlasStackItem['category']; label: string }> = [
  { id: 'language', label: 'Languages' },
  { id: 'framework', label: 'Frameworks' },
  { id: 'ui', label: 'Interface' },
  { id: 'data', label: 'Data' },
  { id: 'auth', label: 'Auth' },
  { id: 'styling', label: 'Styling' },
  { id: 'content', label: 'Content' },
  { id: 'animation', label: 'Motion' },
  { id: 'testing', label: 'Testing' },
  { id: 'hosting', label: 'Hosting' },
  { id: 'tooling', label: 'Tooling' },
];

const DEPLOY_KIND: Record<string, string> = {
  host: 'Host',
  container: 'Container',
  pipeline: 'Pipeline',
  infrastructure: 'Infrastructure',
};

function scriptLabel(script: AtlasScript): string {
  if (script.runner === 'composer') return `composer ${script.name}`;
  if (script.runner === 'cargo') return `cargo ${script.name}`;
  if (script.runner === 'mix') return `mix ${script.name}`;
  if (script.runner === 'go') return `go ${script.name}`;
  if (script.runner === 'flutter') return `flutter ${script.name}`;
  if (script.runner === 'poetry') return `poetry run ${script.name}`;
  return `npm run ${script.name}`;
}

function FileButton({ path, children }: { path: string; children?: ReactNode }) {
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);
  return (
    <button
      type="button"
      className={styles.pathButton}
      onClick={() => select(path)}
      onMouseEnter={() => setHovered(path)}
      onMouseLeave={() => setHovered(null)}
    >
      <span className={styles.pathText}>{children ?? path}</span>
    </button>
  );
}

export default function ProjectStory() {
  const manifest = useAtlas((s) => s.manifest);
  const rawManifest = useAtlas((s) => s.rawManifest);
  const hideNoise = useAtlas((s) => s.hideNoise);
  const setMobilePane = useAtlas((s) => s.setMobilePane);
  const setView = useAtlas((s) => s.setView);
  const view = useAtlas((s) => s.view);
  const setActiveRuntimeFlowId = useAtlas((s) => s.setActiveRuntimeFlowId);
  const noiseCount = useMemo(
    () => rawManifest?.files.filter((f) => isNoisePath(f.path)).length ?? 0,
    [rawManifest],
  );
  if (!manifest) return null;
  const openFlow = (flowId: string | null) => {
    setView('flow');
    if (flowId) setActiveRuntimeFlowId(flowId);
    setMobilePane('map');
  };
  const { story, stack, roles, metrics, flow, scripts, deployment, insights } = manifest;
  const stackGroups = STACK_GROUPS.map((group) => ({
    ...group,
    items: stack.filter((item) => item.category === group.id),
  })).filter((group) => group.items.length > 0);
  const roleTotal = roles.reduce((sum, r) => sum + r.count, 0) || 1;

  const currentView = describeView(view, manifest);
  return (
    <div className={styles.story} data-lenis-prevent>
      <header className={styles.inspectorHead}>
        <p className={styles.kicker}>Project story</p>
        <h2 className={styles.inspectorTitle}>{story.headline}</h2>
      </header>
      <p className={styles.explanation}>{story.summary}</p>
      <div className={styles.flowStepButtons}>
        <ProjectTour />
      </div>
      <details className={styles.block} data-atlas-this-view="">
        <summary className={styles.kicker}>This view · {currentView.label}</summary>
        <p className={styles.muted}>{currentView.what}</p>
        <p className={styles.muted}>{currentView.look}</p>
        <ol className={styles.storyViewSteps}>
          {currentView.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {currentView.summary && (
          <p className={styles.muted}>
            <strong>In this project. </strong>
            {currentView.summary}
          </p>
        )}
      </details>
      {insights?.profile && (
        <div className={styles.block}>
          <p className={styles.kicker}>{insights.profile.label}</p>
          <p className={styles.muted}>{insights.profile.summary}</p>
          <p className={styles.muted}>
            {insights.profile.confidence === 'high'
              ? 'Clear reading'
              : insights.profile.confidence === 'medium'
                ? 'Likely reading'
                : 'Tentative reading'}
            {insights.profile.signals.length > 0
              ? ` · ${insights.profile.signals.slice(0, 4).join(', ')}`
              : ''}
          </p>
          {insights.profile.capabilities && insights.profile.capabilities.length > 0 && (
            <p className={styles.muted}>
              Atlas also sees {insights.profile.capabilities.slice(0, 8).join(', ')}.
            </p>
          )}
          {insights.perspectives && insights.perspectives.length > 0 && (
            <div className={styles.plannerQuestions}>
              {plannerQuestions(insights.profile, insights.perspectives, manifest.files).map(
                (item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.plannerQuestion}
                    onClick={() => {
                      setView(item.perspective);
                      setMobilePane('map');
                    }}
                  >
                    <span className={styles.plannerAsk}>{item.question}</span>
                    <span className={styles.muted}>{item.answer}</span>
                  </button>
                ),
              )}
            </div>
          )}
          {insights.perspectives && insights.perspectives.length > 0 && (
            <div className={styles.flowStepButtons}>
              {[...insights.perspectives]
                .filter((perspective) =>
                  recommendedPerspectives(insights.profile!).includes(perspective.id),
                )
                .sort((a, b) => {
                  const order = recommendedPerspectives(insights.profile!);
                  const aRank = order.indexOf(a.id);
                  const bRank = order.indexOf(b.id);
                  return (aRank === -1 ? 99 : aRank) - (bRank === -1 ? 99 : bRank);
                })
                .map((perspective) => (
                  <button
                    key={perspective.id}
                    type="button"
                    className={styles.ghostButtonSm}
                    onClick={() => {
                      setView(perspective.id);
                      setMobilePane('map');
                    }}
                  >
                    {perspective.label}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {noiseCount > 0 && (
        <div className={styles.block}>
          <div className={styles.blockHead}>
            <span className={styles.muted}>
              {hideNoise
                ? `Hid ${noiseCount.toLocaleString()} cache, backup, log, and runtime files.`
                : `Showing ${noiseCount.toLocaleString()} cache, backup, log, and runtime files.`}
            </span>
            <button
              type="button"
              className={styles.ghostButtonSm}
              onClick={() => void applyHideNoise(!hideNoise)}
            >
              {hideNoise ? 'Show all' : 'Hide noise'}
            </button>
          </div>
        </div>
      )}

      {story.facts.length > 0 && (
        <ul className={styles.factList}>
          {story.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}

      {stackGroups.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Stack</h3>
          <div className={styles.stackGroups}>
            {stackGroups.map((group) => (
              <div key={group.id} className={styles.stackGroup}>
                <span className={styles.stackGroupLabel}>{group.label}</span>
                <ul className={styles.chipList}>
                  {group.items.map((item) => (
                    <li key={item.id} className={styles.chip} title={item.evidence}>
                      {item.name}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {deployment && deployment.targets.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Hosting and deploy</h3>
          <p className={styles.muted}>{deployment.plan}</p>
          <ul className={styles.deployList}>
            {deployment.targets.map((target) => (
              <li key={target.id} className={styles.deployCard}>
                <span className={styles.deployKind}>{DEPLOY_KIND[target.kind] ?? target.kind}</span>
                <span className={styles.flowLabel}>{target.name}</span>
                <span className={styles.muted}>{target.summary}</span>
                {target.files.map((path) => (
                  <FileButton key={path} path={path} />
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.block}>
        <h3 className={styles.blockTitle}>What it is made of</h3>
        <div className={styles.roleBar} aria-hidden="true">
          {roles.map((r) => (
            <span
              key={r.role}
              style={{ flexGrow: r.count, backgroundColor: roleColor(r.role) }}
              title={`${r.label}: ${r.count}`}
            />
          ))}
        </div>
        <ul className={styles.legend}>
          {roles.map((r) => (
            <li key={r.role}>
              <span
                className={styles.dot}
                style={{ backgroundColor: roleColor(r.role) }}
                aria-hidden="true"
              />
              {r.label} <span className={styles.count}>{r.count}</span>
              <span className="sr-only"> ({Math.round((r.count / roleTotal) * 100)}%)</span>
            </li>
          ))}
        </ul>
      </section>

      {insights && insights.systems.nodes.length > 1 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>System map</h3>
          <p className={styles.muted}>
            Folders grouped into systems. Lines are imports; dashed lines are HTTP calls. Pick a box
            to see what it uses.
          </p>
          <SystemMap key={manifest.generatedAt} systems={insights.systems} />
        </section>
      )}

      {insights && insights.runtimeFlows.length > 0 && (
        <section className={styles.block}>
          <div className={styles.blockHead}>
            <h3 className={styles.blockTitle}>Flows traced from imports</h3>
            <button type="button" className={styles.ghostButtonSm} onClick={() => openFlow(null)}>
              Open Flow
            </button>
          </div>
          <p className={styles.muted}>
            Follows import links from an entry file. This is what the code can reach, not a
            recording of it running.
          </p>
          <ul className={styles.deployList}>
            {insights.runtimeFlows.map((rf) => (
              <li key={rf.id} className={styles.deployCard}>
                <div className={styles.blockHead}>
                  <span className={styles.flowLabel}>{rf.label}</span>
                  <button
                    type="button"
                    className={styles.ghostButtonSm}
                    onClick={() => openFlow(rf.id)}
                  >
                    Step through
                  </button>
                </div>
                <span className={styles.muted}>
                  {rf.steps
                    .map((s) => `${s.label}${s.safetyGated ? ' [guarded]' : ''}`)
                    .join(' → ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {insights && insights.safety.guards.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Safety &amp; guardrails</h3>
          <p className={styles.muted}>
            Matched by file name: auth, approval, path check, and audit files.{' '}
            {insights.safety.protectedPaths.length} file
            {insights.safety.protectedPaths.length === 1 ? ' imports' : 's import'} one directly. A
            missing import is a prompt to check, not proof of a gap.
          </p>
          <ul className={styles.linkList}>
            {insights.safety.guards.slice(0, 6).map((g) => (
              <li key={g.path} className={styles.metricRow}>
                <FileButton path={g.path} />
                <span className={styles.count}>
                  {g.category} · {g.dependents}
                </span>
              </li>
            ))}
          </ul>
          {insights.safety.unprotectedEntries.length > 0 && (
            <>
              <p className={styles.muted}>
                Entry/tool files without a direct guard import (
                {insights.safety.unprotectedEntries.length}):
              </p>
              <ul className={styles.linkList}>
                {insights.safety.unprotectedEntries.slice(0, 5).map((path) => (
                  <li key={path}>
                    <FileButton path={path} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {insights && insights.hotspots.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Hotspots &amp; refactor candidates</h3>
          <ul className={styles.stepList}>
            {insights.hotspots.slice(0, 8).map((h) => (
              <li key={h.path}>
                <FileButton path={h.path} />
                <span className={styles.muted}>{h.reasons.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {flow.stages.length > 1 && (
        <section className={styles.block}>
          <div className={styles.blockHead}>
            <h3 className={styles.blockTitle}>How data flows</h3>
            <button type="button" className={styles.ghostButtonSm} onClick={() => openFlow(null)}>
              View in 3D
            </button>
          </div>
          <ol className={styles.flowList}>
            {flow.stages.map((stage) => (
              <li key={stage.id}>
                <span className={styles.flowLabel}>{stage.label}</span>
                <span className={styles.muted}>
                  {stage.files.length} file{stage.files.length === 1 ? '' : 's'}
                </span>
              </li>
            ))}
          </ol>
          <p className={styles.muted}>
            {flow.source === 'docs' && flow.sourcePath
              ? `Taken from ${flow.sourcePath}.`
              : 'Inferred from file roles; add an arrow chain to your architecture docs to customize it.'}
          </p>
        </section>
      )}

      {story.startHere.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Start reading here</h3>
          <ol className={styles.stepList}>
            {story.startHere.map((step) => (
              <li key={step.path}>
                <FileButton path={step.path} />
                <span className={styles.muted}>{step.reason}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {story.editGuide.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Where to edit what</h3>
          <ul className={styles.stepList}>
            {story.editGuide.map((item) => (
              <li key={`${item.task}-${item.path}`}>
                <span className={styles.flowLabel}>{item.task}</span>
                <FileButton path={item.path} />
                <span className={styles.muted}>{item.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {metrics.hotspots.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Hot spots (most imported)</h3>
          <ul className={styles.linkList}>
            {metrics.hotspots.slice(0, 8).map((h) => (
              <li key={h.path} className={styles.metricRow}>
                <FileButton path={h.path} />
                <span className={styles.count}>{h.dependents}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Health</h3>
        <ul className={styles.healthList}>
          <li data-tone={metrics.cycles.length ? 'warn' : 'ok'}>
            {metrics.cycles.length
              ? `${metrics.cycles.length} import cycle(s)`
              : 'No import cycles'}
          </li>
          <li data-tone={metrics.orphans.length ? 'warn' : 'ok'}>
            {metrics.orphans.length
              ? `${metrics.orphans.length} file(s) nothing imports`
              : 'Every code file is used somewhere'}
          </li>
        </ul>
        {metrics.cycles.slice(0, 3).map((cycle) => (
          <p key={cycle.join('>')} className={styles.cycle}>
            {cycle.map((p) => p.split('/').pop()).join(' → ')} → {cycle[0]?.split('/').pop()}
          </p>
        ))}
        {metrics.orphans.length > 0 && (
          <ul className={styles.linkList}>
            {metrics.orphans.slice(0, 8).map((path) => (
              <li key={path}>
                <FileButton path={path} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {scripts.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>Scripts</h3>
          <dl className={styles.scriptList}>
            {scripts.slice(0, 12).map((script) => (
              <div key={script.name}>
                <dt>
                  <code>{scriptLabel(script)}</code>
                </dt>
                <dd>{script.explanation}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
