import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { exportSnapshot } from './snapshot';
import { readableProjectName } from './projectTitle';
import { useAtlas } from './store';
import { useAtlasAccount } from '../auth/useAtlasAccount';
import m from './AtlasMobile.module.css';

const ORIGIN_SHORT = {
  demo: 'Sample',
  drop: 'Yours',
  cache: 'Cached',
  snapshot: 'Snap',
  github: 'GitHub',
} as const;

/** Floating glass HUD on the map pane — portaled so it stays above the stage. */
export default function MobileHud() {
  const menuId = useId();
  const manifest = useAtlas((s) => s.manifest);
  const origin = useAtlas((s) => s.origin);
  const status = useAtlas((s) => s.status);
  const setLoaderOpen = useAtlas((s) => s.setLoaderOpen);
  const setShareTarget = useAtlas((s) => s.setShareTarget);
  const githubProject = useAtlas((s) => s.githubProject);
  const setAiSettingsOpen = useAtlas((s) => s.setAiSettingsOpen);
  const { isAdmin } = useAtlasAccount();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const title = manifest
    ? readableProjectName(manifest.projectName, githubProject?.fullName)
    : status.phase === 'idle'
      ? 'Project Atlas'
      : 'Loading…';

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && menuRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  const hud = (
    <header className={m.hud} aria-label="Atlas map controls">
      <div className={m.hudMain}>
        <p className={m.hudCompactLine}>
          <span className={m.hudBadge}>
            {origin === 'github' && githubProject?.access === 'view'
              ? 'Shared'
              : origin
                ? ORIGIN_SHORT[origin]
                : 'Atlas'}
          </span>
          <span className={m.hudTitle} title={manifest?.projectName ?? title}>
            {title}
          </span>
          {manifest && (
            <span className={m.hudStatsInline} aria-hidden="true">
              {manifest.totalFiles.toLocaleString('en-US')}·
              {manifest.totalEdges.toLocaleString('en-US')}
            </span>
          )}
        </p>
        {manifest && (
          <span className={m.hudVisuallyHidden}>
            {manifest.totalFiles.toLocaleString('en-US')} files,{' '}
            {manifest.totalEdges.toLocaleString('en-US')} links
          </span>
        )}
      </div>
      <div className={m.hudActions} ref={menuRef}>
        <button
          type="button"
          className={m.hudFab}
          aria-label="Load project"
          onClick={() => setLoaderOpen(true)}
        >
          +
        </button>
        <button
          type="button"
          className={m.hudFabGhost}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-haspopup="menu"
          aria-label="More actions"
          onClick={() => setMenuOpen((open) => !open)}
        >
          ⋯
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
            <li>
              <a role="menuitem" className={m.mobileMenuItem} href="/guide">
                Guide
              </a>
            </li>
          </menu>
        )}
      </div>
    </header>
  );

  if (!mounted) return null;
  return createPortal(hud, document.body);
}
