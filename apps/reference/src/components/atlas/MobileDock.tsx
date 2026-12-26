import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtlas, type MobilePane } from './store';
import { MOBILE_MAP_VIEWS, primaryViews } from './viewModes';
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

  useEffect(() => setMounted(true), []);

  const showViewRail = pane === 'map' && Boolean(manifest);

  const dock = (
    <div className={m.dockWrap} data-atlas-dock-chrome="">
      {showViewRail && (
        <div
          className={`${styles.viewTabs} ${m.viewRail} ${m.dockViewRail}`}
          role="group"
          aria-label="3D view mode"
        >
          {primaryViews(MOBILE_MAP_VIEWS, manifest, view, showAllViews).map((v) => {
            const perspective = manifest?.insights?.perspectives?.find((item) => item.id === v.id);
            return (
              <button
                key={v.id}
                type="button"
                className={`${styles.viewTab} ${m.viewRailTab}${view === v.id ? ` ${m.viewRailTabPressed}` : ''}`}
                aria-pressed={view === v.id}
                title={perspective?.summary ?? v.hint}
                onClick={() => setView(v.id)}
              >
                <span className={m.viewRailIcon} aria-hidden="true">
                  {v.icon}
                </span>
                {perspective?.label ?? v.label}
              </button>
            );
          })}
          <button
            type="button"
            className={`${styles.viewTab} ${m.viewRailTab}`}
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
