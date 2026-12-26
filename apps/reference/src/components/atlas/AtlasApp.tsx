import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ROLE_META } from '@agency/atlas';
import { roleColor } from '../../lib/role-colors';
import AiSettingsDialog from './ai/AiSettingsDialog';
import AskPanel from './ai/AskPanel';
import Fallback2D from './Fallback2D';
import FlowGuide from './FlowGuide';
import PerspectiveGuide from './PerspectiveGuide';
import PerspectiveMap2D from './PerspectiveMap2D';
import MobileAtmosphere from './MobileAtmosphere';
import MobileDock from './MobileDock';
import MobileHeader from './MobileHeader';
import MobileAsideSheet from './MobileAsideSheet';
import DesktopAsideFrame from './DesktopAsideFrame';
import { useDesktopAsideLayout } from './useDesktopAsideLayout';
import MobileHud from './MobileHud';
import TreeMap2D from './TreeMap2D';
import TreeToolbar from './TreeToolbar';
import { useMobileAtlas } from './useMobileAtlas';
import Inspector from './Inspector';
import LoaderDialog, { handleDataTransfer, LoaderInputs } from './LoaderDialog';
import ShareDialog from './ShareDialog';
import { loadDemo, restoreLastProject } from './loader';
import ProjectStory from './ProjectStory';
import { detectGraphics, useReducedMotion, type GraphicsSupport } from './scene/capabilities';
import { exportSnapshot } from './snapshot';
import { isPerspectiveView, useAtlas, type AtlasView, type SidePanel } from './store';
import TreeList from './TreeList';
import { viewTabs, VIEWS } from './viewModes';
import styles from './Atlas.module.css';

const Scene = lazy(() => import('./scene/Scene'));

const PANELS: Array<{ id: SidePanel; label: string }> = [
  { id: 'inspector', label: 'Inspector' },
  { id: 'story', label: 'Story' },
  { id: 'ask', label: 'Ask AI' },
];

const ORIGIN_LABEL = {
  demo: 'Sample project',
  drop: 'Your project · local only',
  cache: 'Your project · restored',
  snapshot: 'Snapshot · no source',
  github: 'GitHub',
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

function WelcomeHero() {
  const setLoaderOpen = useAtlas((s) => s.setLoaderOpen);
  return (
    <div className={styles.welcome} aria-labelledby="atlas-welcome-title">
      <p className={styles.welcomeKicker}>Map a repository or a folder</p>
      <h2 id="atlas-welcome-title" className={styles.welcomeTitle}>
        Map any codebase in 3D
      </h2>
      <p className={styles.welcomeText}>
        Choose a GitHub repository, or drop a folder or ZIP. Folder drops stay on this device. A
        GitHub map is downloaded for this session and is not saved on the server.
      </p>
      <div className={styles.welcomeActions}>
        <button
          type="button"
          className={styles.primaryButtonSm}
          onClick={() => setLoaderOpen(true)}
        >
          Load project
        </button>
        <button type="button" className={styles.ghostButtonSm} onClick={() => void loadDemo()}>
          Try sample
        </button>
      </div>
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
  const manifest = useAtlas((s) => s.manifest);
  const status = useAtlas((s) => s.status);
  const view = useAtlas((s) => s.view);
  const setView = useAtlas((s) => s.setView);
  const mobile = useMobileAtlas();
  const positions = useAtlas((s) => s.positions);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const treeMap = useAtlas((s) => s.treeMap);
  const setViewStore = useAtlas((s) => s.setView);
  const reduced = useReducedMotion();
  const [graphics, setGraphics] = useState<GraphicsSupport | null>(null);
  const [showAllViews, setShowAllViews] = useState(false);
  const viewTabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Wait for the first paint before deciding to pull in three.js
    const id = window.requestAnimationFrame(() => setGraphics(detectGraphics()));
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const current = viewTabsRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [view, showAllViews]);

  useEffect(() => {
    if (mobile && view === 'tree') setViewStore('galaxy');
  }, [mobile, view, setViewStore]);

  const showWelcome = !manifest && status.phase === 'idle';
  const treeFlat =
    !mobile && manifest && view === 'tree' && (treeMap === '2d' || graphics?.webgl === false);
  return (
    <section className={styles.stage} aria-label="3D project view" data-atlas-stage={view}>
      {manifest && view === 'tree' && !mobile && <TreeToolbar />}
      {graphics?.webgl !== false && manifest && !mobile && (
        <div className={styles.viewTabs} role="group" aria-label="3D view mode">
          <div className={styles.viewTabScroll} ref={viewTabsRef}>
            {viewTabs(VIEWS, manifest, view, showAllViews).map((item) => {
              if (item.type === 'family') {
                return (
                  <span key={item.id} className={styles.viewFamily}>
                    {item.label}
                  </span>
                );
              }
              const perspective = manifest?.insights?.perspectives?.find(
                (perspectiveItem) => perspectiveItem.id === item.id,
              );
              return (
                <button
                  key={item.id}
                  type="button"
                  className={styles.viewTab}
                  aria-pressed={view === item.id}
                  title={perspective?.summary ?? item.hint}
                  onClick={() => setView(item.id)}
                >
                  <span className={styles.viewTabIcon} aria-hidden="true">
                    {item.icon}
                  </span>
                  {perspective?.label ?? item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={`${styles.viewTab} ${styles.viewTabMore}`}
            aria-pressed={showAllViews}
            onClick={() => setShowAllViews((open) => !open)}
          >
            {showAllViews ? 'Fewer' : 'More'}
          </button>
        </div>
      )}

      <div
        className={styles.canvasWrap}
        aria-hidden={graphics?.webgl ? 'true' : undefined}
        data-atlas-view={view}
      >
        {showWelcome ? (
          <WelcomeHero />
        ) : treeFlat ? (
          <TreeMap2D />
        ) : graphics?.webgl && (positions || isPerspectiveView(view)) ? (
          <Suspense fallback={<div className={styles.poster} />}>
            <Scene reduced={reduced} lowTier={graphics.lowTier} />
          </Suspense>
        ) : graphics && !graphics.webgl && manifest && isPerspectiveView(view) ? (
          <PerspectiveMap2D
            perspectiveId={view as Exclude<AtlasView, 'galaxy' | 'tree' | 'flow'>}
          />
        ) : graphics && !graphics.webgl && manifest ? (
          <Fallback2D />
        ) : (
          <div className={styles.poster} />
        )}
      </div>

      <StatusOverlay />
      {view === 'flow' && graphics?.webgl ? (
        <FlowGuide />
      ) : isPerspectiveView(view) ? (
        <PerspectiveGuide perspectiveId={view as Exclude<AtlasView, 'galaxy' | 'tree' | 'flow'>} />
      ) : (
        <>
          <Legend />
          <div className={styles.stageHint}>
            {selected ? (
              <button type="button" className={styles.ghostButtonSm} onClick={() => select(null)}>
                Clear selection
              </button>
            ) : view === 'tree' ? (
              <span>Use the file list or map · expand folders with +</span>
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
  const setShareTarget = useAtlas((s) => s.setShareTarget);
  const githubProject = useAtlas((s) => s.githubProject);
  const setAiSettingsOpen = useAtlas((s) => s.setAiSettingsOpen);
  const select = useAtlas((s) => s.select);
  const status = useAtlas((s) => s.status);
  const [hydrated, setHydrated] = useState(false);

  useHashSync();

  useEffect(() => {
    setHydrated(true);
    void (async () => {
      const forceDemo = new URLSearchParams(window.location.search).has('demo');
      if (forceDemo) {
        await loadDemo();
        return;
      }
      if (await restoreLastProject()) return;
      useAtlas.getState().setStatus({ phase: 'idle', message: '', progress: null });
    })();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !useAtlas.getState().loaderOpen &&
        !useAtlas.getState().aiSettingsOpen &&
        !useAtlas.getState().shareTarget
      ) {
        select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select]);

  const routes = useMemo(() => manifest?.files.filter((f) => f.route).length ?? 0, [manifest]);
  const mobile = useMobileAtlas();
  const mobilePane = useAtlas((s) => s.mobilePane);
  const mobileAsideSnap = useAtlas((s) => s.mobileAsideSnap);
  const selected = useAtlas((s) => s.selected);
  const index = useAtlas((s) => s.index);

  const asideCollapsed = mobile && mobilePane === 'files' && mobileAsideSnap.files === 'collapsed';
  const desktopAside = useAtlas((s) => s.desktopAside);
  const toggleDesktopAside = useAtlas((s) => s.toggleDesktopAside);

  useDesktopAsideLayout(!mobile);

  const selectedLabel = selected
    ? (index?.files.get(selected)?.name ?? index?.folders.get(selected)?.name ?? selected)
    : undefined;

  return (
    <div
      className={mobile ? `${styles.app} atlas-mobile-award` : styles.app}
      data-atlas-ready={hydrated && status.phase === 'ready' ? 'true' : 'false'}
      data-mobile={mobile || undefined}
      data-mobile-pane={mobile ? mobilePane : undefined}
      data-aside-collapsed={asideCollapsed ? 'true' : undefined}
      data-desktop-left={!mobile ? desktopAside.left : undefined}
      data-desktop-right={!mobile ? desktopAside.right : undefined}
    >
      {mobile && <MobileAtmosphere />}
      {mobile && mobilePane === 'map' ? <MobileHud /> : null}
      {mobile && mobilePane !== 'map' && !asideCollapsed ? <MobileHeader /> : null}
      {!mobile && (
        <header className={styles.toolbar}>
          <div className={styles.titleBlock}>
            <p className={styles.kicker}>
              Atlas
              {origin
                ? ` · ${
                    origin === 'github' && githubProject?.access === 'view'
                      ? 'Shared with you'
                      : ORIGIN_LABEL[origin]
                  }`
                : ''}
            </p>
            <h1 className={styles.projectTitle}>
              {manifest?.projectName ?? (status.phase === 'idle' ? 'Project Atlas' : 'Loading…')}
            </h1>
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
            {githubProject?.access === 'owner' ? (
              <button
                type="button"
                className={styles.ghostButtonSm}
                onClick={() =>
                  setShareTarget({ id: githubProject.id, fullName: githubProject.fullName })
                }
              >
                Share
              </button>
            ) : null}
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
      )}

      <aside className={styles.left} aria-label="Project files">
        {mobile && mobilePane === 'files' ? (
          <MobileAsideSheet
            id="files"
            title="Files"
            subtitle={selectedLabel ? `Selected · ${selectedLabel}` : 'Search and browse folders'}
          >
            <TreeList />
          </MobileAsideSheet>
        ) : mobile ? null : (
          <DesktopAsideFrame
            title="Project files"
            shortLabel="Files"
            collapsed={desktopAside.left === 'collapsed'}
            onToggle={() => toggleDesktopAside('left')}
          >
            <TreeList />
          </DesktopAsideFrame>
        )}
      </aside>

      <Stage />

      <aside className={styles.right} aria-label="Details">
        {mobile ? (
          <>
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
              <div key={panel} className={styles.panelBodyInner}>
                {panel === 'inspector' && <Inspector />}
                {panel === 'story' && <ProjectStory />}
                {panel === 'ask' && <AskPanel />}
              </div>
            </div>
          </>
        ) : (
          <DesktopAsideFrame
            title="Details"
            shortLabel="Info"
            collapsed={desktopAside.right === 'collapsed'}
            onToggle={() => toggleDesktopAside('right')}
          >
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
              <div key={panel} className={styles.panelBodyInner}>
                {panel === 'inspector' && <Inspector />}
                {panel === 'story' && <ProjectStory />}
                {panel === 'ask' && <AskPanel />}
              </div>
            </div>
          </DesktopAsideFrame>
        )}
      </aside>

      <LoaderInputs />
      <LoaderDialog />
      <ShareDialog />
      <AiSettingsDialog />
      <DropOverlay />
      {mobile && <MobileDock />}
    </div>
  );
}
