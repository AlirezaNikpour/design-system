import { useEffect, useId, useRef, useState } from 'react';
import { exportSnapshot } from './snapshot';
import { readableProjectName } from './projectTitle';
import { useAtlas } from './store';
import { useAtlasAccount } from '../auth/useAtlasAccount';
import m from './AtlasMobile.module.css';

const ORIGIN_SHORT = {
  demo: 'Sample',
  drop: 'Local',
  cache: 'Restored',
  snapshot: 'Snapshot',
  github: 'GitHub',
} as const;

/** Editorial header for Files and Details panes. */
export default function MobileHeader() {
  const menuId = useId();
  const manifest = useAtlas((s) => s.manifest);
  const origin = useAtlas((s) => s.origin);
  const status = useAtlas((s) => s.status);
  const mobilePane = useAtlas((s) => s.mobilePane);
  const setLoaderOpen = useAtlas((s) => s.setLoaderOpen);
  const setShareTarget = useAtlas((s) => s.setShareTarget);
  const githubProject = useAtlas((s) => s.githubProject);
  const setAiSettingsOpen = useAtlas((s) => s.setAiSettingsOpen);
  const { isAdmin } = useAtlasAccount();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const title = manifest
    ? readableProjectName(manifest.projectName, githubProject?.fullName)
    : status.phase === 'idle'
      ? 'Project Atlas'
      : 'Loading…';

  const paneTitle =
    mobilePane === 'files' ? 'Browse' : mobilePane === 'details' ? 'Understand' : 'Atlas';

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && wrapRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  return (
    <header className={m.editorialHeader}>
      <p className={m.editorialKicker}>
        {origin === 'github' && githubProject?.access === 'view'
          ? 'Shared'
          : origin
            ? ORIGIN_SHORT[origin]
            : 'Atlas'}{' '}
        — {paneTitle}
      </p>
      <h1 className={m.editorialTitle} title={manifest?.projectName ?? title}>
        {title}
      </h1>
      {manifest && (
        <div className={m.editorialMeta}>
          <span>{manifest.totalFiles.toLocaleString('en-US')} files</span>
          <span>{manifest.totalEdges.toLocaleString('en-US')} links</span>
        </div>
      )}
      <div className={m.editorialActions} ref={wrapRef}>
        <button type="button" className={m.editorialBtnPrimary} onClick={() => setLoaderOpen(true)}>
          Load project
        </button>
        <button
          type="button"
          className={m.editorialBtn}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          More
        </button>
        {menuOpen && (
          <menu id={menuId} className={m.mobileMenu} aria-label="Project actions">
            <li>
              <button
                type="button"
                role="menuitem"
                className={m.mobileMenuItem}
                disabled={!manifest}
                onClick={() => {
                  setMenuOpen(false);
                  if (manifest) exportSnapshot(manifest);
                }}
              >
                Export snapshot
              </button>
            </li>
            {githubProject?.access === 'owner' ? (
              <li>
                <button
                  type="button"
                  role="menuitem"
                  className={m.mobileMenuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    setShareTarget({ id: githubProject.id, fullName: githubProject.fullName });
                  }}
                >
                  Share
                </button>
              </li>
            ) : null}
            {isAdmin ? (
              <li>
                <button
                  type="button"
                  role="menuitem"
                  className={m.mobileMenuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    setAiSettingsOpen(true);
                  }}
                >
                  AI settings
                </button>
              </li>
            ) : null}
          </menu>
        )}
      </div>
    </header>
  );
}
