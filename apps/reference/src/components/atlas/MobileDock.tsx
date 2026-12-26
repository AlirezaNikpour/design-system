import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtlas, type MobilePane } from './store';
import ViewPicker from './ViewPicker';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const showViewRail = pane === 'map' && Boolean(manifest);

  const dock = (
    <div className={m.dockWrap} data-atlas-dock-chrome="">
      {showViewRail && (
        <div className={`${m.viewRail} ${m.dockViewRail}`}>
          <ViewPicker mobile />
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
