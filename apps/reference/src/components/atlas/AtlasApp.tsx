import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ROLE_META } from '@agency/atlas';
import { roleColor } from '../../lib/role-colors';
import AiSettingsDialog from './ai/AiSettingsDialog';
import AskPanel from './ai/AskPanel';
import Fallback2D from './Fallback2D';
import FlowGuide from './FlowGuide';
import Inspector from './Inspector';
import LoaderDialog, { handleDataTransfer, LoaderInputs } from './LoaderDialog';
import { loadDemo, restoreLastProject } from './loader';
import ProjectStory from './ProjectStory';
import { detectGraphics, useReducedMotion, type GraphicsSupport } from './scene/capabilities';
import { exportSnapshot } from './snapshot';
import { useAtlas, type AtlasView, type SidePanel } from './store';
import TreeList from './TreeList';
import styles from './Atlas.module.css';

const Scene = lazy(() => import('./scene/Scene'));

const VIEWS: Array<{ id: AtlasView; label: string; hint: string }> = [
  { id: 'galaxy', label: 'Galaxy', hint: 'Every file as a star, wired by imports' },
  { id: 'tree', label: 'Tree', hint: 'The folder hierarchy as a 3D tree' },
  { id: 'flow', label: 'Flow', hint: 'How data moves through the layers' },
];

const PANELS: Array<{ id: SidePanel; label: string }> = [
  { id: 'inspector', label: 'Inspector' },
  { id: 'story', label: 'Story' },
  { id: 'ask', label: 'Ask AI' },
];

const ORIGIN_LABEL = {
  demo: 'Demo · this design system',
  drop: 'Your project · local only',
  cache: 'Your project · restored',
  snapshot: 'Snapshot · no source',
} as const;

function useHashSync() {
  const manifest = useAtlas((s) => s.manifest);
  const select = useAtlas((s) => s.select);

  useEffect(() => {
    if (!manifest) return;
    const apply = () => {
      const match = window.location.hash.match(/^#path=(.+)$/);
      if (match) select(decodeURIComponent(match[1]!));
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [manifest, select]);

  useEffect(
    () =>
      useAtlas.subscribe((state, previous) => {
        if (state.selected === previous.selected || !state.manifest) return;
        const hash = state.selected ? `#path=${encodeURIComponent(state.selected)}` : '';
        if (window.location.hash !== hash) {
          window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}${window.location.search}${hash}`,
          );
        }
      }),
    [],
  );
}

function StatusOverlay() {
  const status = useAtlas((s) => s.status);
  const setLoaderOpen = useAtlas((s) => s.setLoaderOpen);
  if (status.phase === 'ready' || status.phase === 'idle') return null;
  const isError = status.phase === 'error';
  return (
    <div
      className={styles.status}
      role={isError ? 'alert' : 'status'}
      data-atlas-status={status.phase}
    >
      {!isError && <span className={styles.spinner} aria-hidden="true" />}
      <p className={styles.statusText}>{status.message}</p>
      {status.progress !== null && !isError && (
        <div className={styles.progress} aria-hidden="true">
          <span style={{ transform: `scaleX(${status.progress})` }} />
        </div>
      )}
      {isError && (
        <div className={styles.loaderActions}>
          <button
            type="button"
            className={styles.primaryButtonSm}
            onClick={() => setLoaderOpen(true)}
          >
            Try another project
          </button>
          <button type="button" className={styles.ghostButtonSm} onClick={() => void loadDemo()}>
            Load demo
          </button>
        </div>
      )}
    </div>
  );
}

function Legend() {
  const manifest = useAtlas((s) => s.manifest);
  if (!manifest) return null;
  return (
    <ul className={styles.stageLegend} aria-label="Color legend">
      {manifest.roles.slice(0, 8).map((r) => (
        <li key={r.role}>
          <span
            className={styles.dot}
            style={{ backgroundColor: roleColor(r.role) }}
            aria-hidden="true"
          />
          {ROLE_META[r.role].label}
        </li>
      ))}
    </ul>
  );
}

function Stage() {
  const view = useAtlas((s) => s.view);
  const setView = useAtlas((s) => s.setView);
  const positions = useAtlas((s) => s.positions);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const reduced = useReducedMotion();
  const [graphics, setGraphics] = useState<GraphicsSupport | null>(null);

  useEffect(() => {
    // Wait for the first paint before deciding to pull in three.js
    const id = window.requestAnimationFrame(() => setGraphics(detectGraphics()));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <section className={styles.stage} aria-label="3D project view">
      {graphics?.webgl !== false && (
        <div className={styles.viewTabs} role="group" aria-label="3D view mode">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={styles.viewTab}
              aria-pressed={view === v.id}
              title={v.hint}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      <div
        className={styles.canvasWrap}
        aria-hidden={graphics?.webgl ? 'true' : undefined}
        data-atlas-view={view}
      >
        {graphics?.webgl && positions ? (
          <Suspense fallback={<div className={styles.poster} />}>
            <Scene reduced={reduced} lowTier={graphics.lowTier} />
          </Suspense>
        ) : graphics && !graphics.webgl ? (
          <Fallback2D />
        ) : (
          <div className={styles.poster} />
        )}
      </div>

      <StatusOverlay />
      {view === 'flow' && graphics?.webgl ? (
        <FlowGuide />
      ) : (
        <>
          <Legend />
          <div className={styles.stageHint}>
            {selected ? (
              <button type="button" className={styles.ghostButtonSm} onClick={() => select(null)}>
                Clear selection
              </button>
            ) : graphics?.webgl === false ? (
              <span>Click a dot to inspect it</span>
            ) : (
              <span>Drag to orbit · scroll to zoom · click a star</span>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function DropOverlay() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files');
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event) || useAtlas.getState().loaderOpen) return;
      depth += 1;
      setActive(true);
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setActive(false);
    };
    const onOver = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event) || useAtlas.getState().loaderOpen) return;
      event.preventDefault();
      depth = 0;
      setActive(false);
      if (event.dataTransfer) void handleDataTransfer(event.dataTransfer);
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);
  if (!active) return null;
  return (
    <div className={styles.dropOverlay} aria-hidden="true">
      <p>Drop to map your project</p>
      <span>Folders and .zip files · analyzed locally</span>
    </div>
  );
}

export default function AtlasApp() {
  const manifest = useAtlas((s) => s.manifest);
  const origin = useAtlas((s) => s.origin);
  const panel = useAtlas((s) => s.panel);
  const setPanel = useAtlas((s) => s.setPanel);
  const setLoaderOpen = useAtlas((s) => s.setLoaderOpen);
  const setAiSettingsOpen = useAtlas((s) => s.setAiSettingsOpen);
  const select = useAtlas((s) => s.select);
  const status = useAtlas((s) => s.status);
  const [hydrated, setHydrated] = useState(false);

  useHashSync();

  useEffect(() => {
    setHydrated(true);
    void (async () => {
      const forceDemo = new URLSearchParams(window.location.search).has('demo');
      if (!forceDemo && (await restoreLastProject())) return;
      await loadDemo();
    })();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !useAtlas.getState().loaderOpen &&
        !useAtlas.getState().aiSettingsOpen
      ) {
        select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select]);

  const routes = useMemo(() => manifest?.files.filter((f) => f.route).length ?? 0, [manifest]);

  return (
    <div
      className={styles.app}
      data-atlas-ready={hydrated && status.phase === 'ready' ? 'true' : 'false'}
    >
      <header className={styles.toolbar}>
        <div className={styles.titleBlock}>
          <p className={styles.kicker}>Atlas{origin ? ` · ${ORIGIN_LABEL[origin]}` : ''}</p>
          <h1 className={styles.projectTitle}>{manifest?.projectName ?? 'Loading…'}</h1>
          {manifest && (
            <p className={styles.projectStats} data-atlas-stats>
              <span data-atlas-file-count={manifest.totalFiles}>
                {manifest.totalFiles.toLocaleString('en-US')} files
              </span>
              <span>{manifest.totalEdges.toLocaleString('en-US')} links</span>
              {routes > 0 && <span>{routes} routes</span>}
              <span>{manifest.totalLines.toLocaleString('en-US')} lines</span>
            </p>
          )}
        </div>
        <div className={styles.toolbarActions}>
          <button
            type="button"
            className={styles.primaryButtonSm}
            onClick={() => setLoaderOpen(true)}
          >
            Load project
          </button>
          <button
            type="button"
            className={styles.ghostButtonSm}
            disabled={!manifest}
            onClick={() => manifest && exportSnapshot(manifest)}
          >
            Export snapshot
          </button>
          <button
            type="button"
            className={styles.ghostButtonSm}
            onClick={() => setAiSettingsOpen(true)}
            aria-label="AI settings"
          >
            ✦ AI
          </button>
        </div>
      </header>

      <aside className={styles.left} aria-label="Project files">
        <TreeList />
      </aside>

      <Stage />

      <aside className={styles.right} aria-label="Details">
        <div className={styles.panelTabs} role="tablist" aria-label="Details panels">
          {PANELS.map((p) => (
            <button
              key={p.id}
              id={`atlas-tab-${p.id}`}
              type="button"
              role="tab"
              aria-selected={panel === p.id}
              aria-controls={`atlas-panel-${p.id}`}
              tabIndex={panel === p.id ? 0 : -1}
              className={styles.panelTab}
              onClick={() => setPanel(p.id)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                const i = PANELS.findIndex((x) => x.id === panel);
                const next =
                  PANELS[
                    (i + (event.key === 'ArrowRight' ? 1 : PANELS.length - 1)) % PANELS.length
                  ]!;
                setPanel(next.id);
                document.getElementById(`atlas-tab-${next.id}`)?.focus();
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div
          id={`atlas-panel-${panel}`}
          role="tabpanel"
          aria-labelledby={`atlas-tab-${panel}`}
          className={styles.panelBody}
        >
          {panel === 'inspector' && <Inspector />}
          {panel === 'story' && <ProjectStory />}
          {panel === 'ask' && <AskPanel />}
        </div>
      </aside>

      <LoaderInputs />
      <LoaderDialog />
      <AiSettingsDialog />
      <DropOverlay />
    </div>
  );
}
