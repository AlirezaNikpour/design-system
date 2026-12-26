import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtlas, type MobilePane } from './store';
import { MOBILE_MAP_VIEWS, viewTabs } from './viewModes';
import styles from './Atlas.module.css';
import m from './AtlasMobile.module.css';

const PANES: Array<{ id: MobilePane; label: string; hint: string; glyph: string }> = [
  { id: 'map', label: 'Map', hint: 'Galaxy, tree, or flow view', glyph: '◎' },
  { id: 'files', label: 'Files', hint: 'Search and browse the project tree', glyph: '▤' },
  { id: 'details', label: 'Details', hint: 'Inspector, story, and Ask AI', glyph: '✦' },
];

const INDEX: Record<MobilePane, number> = { map: 0, files: 1, details: 2 };

/** Floating island navigation — portaled so fixed centering is viewport-true. */
export default function MobileDock() {
  const pane = useAtlas((s) => s.mobilePane);
  const detailGlow = useAtlas((s) => s.mobileDetailGlow);
  const setMobilePane = useAtlas((s) => s.setMobilePane);
  const manifest = useAtlas((s) => s.manifest);
  const view = useAtlas((s) => s.view);
  const setView = useAtlas((s) => s.setView);
  const [mounted, setMounted] = useState(false);
  const [showAllViews, setShowAllViews] = useState(false);
  const viewTabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const current = viewTabsRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [view, showAllViews, pane]);

  const showViewRail = pane === 'map' && Boolean(manifest);

  const dock = (
    <div className={m.dockWrap} data-atlas-dock-chrome="">
      {showViewRail && (
        <div
          className={`${styles.viewTabs} ${m.viewRail} ${m.dockViewRail}`}
          role="group"
          aria-label="3D view mode"
        >
          <div className={styles.viewTabScroll} ref={viewTabsRef}>
            {viewTabs(MOBILE_MAP_VIEWS, manifest, view, showAllViews).map((item) => {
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
                  className={`${styles.viewTab} ${m.viewRailTab}${view === item.id ? ` ${m.viewRailTabPressed}` : ''}`}
                  aria-pressed={view === item.id}
                  title={perspective?.summary ?? item.hint}
                  onClick={() => setView(item.id)}
                >
                  <span className={m.viewRailIcon} aria-hidden="true">
                    {item.icon}
                  </span>
                  {perspective?.label ?? item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={`${styles.viewTab} ${styles.viewTabMore} ${m.viewRailTab}`}
            aria-pressed={showAllViews}
            onClick={() => setShowAllViews((open) => !open)}
          >
            {showAllViews ? 'Fewer' : 'More'}
          </button>
        </div>
      )}
      <nav className={m.dock} aria-label="Atlas panels">
        <span
          className={m.dockIndicator}
          aria-hidden="true"
          style={{ transform: `translateX(${INDEX[pane] * 100}%)` }}
        />
        {PANES.map((item) => {
          const active = pane === item.id;
          const glow = item.id === 'details' && detailGlow && !active;
          const className = [m.dockItem, active && m.dockItemActive, glow && m.dockItemGlow]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={item.id}
              type="button"
              className={className}
              aria-current={active ? 'page' : undefined}
              data-detail-glow={glow ? 'true' : undefined}
              title={glow ? 'New file selected — open Details' : item.hint}
              onClick={() => setMobilePane(item.id)}
            >
              <span className={m.dockIcon} aria-hidden="true">
                {item.glyph}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );

  if (!mounted) return null;
  return createPortal(dock, document.body);
}
