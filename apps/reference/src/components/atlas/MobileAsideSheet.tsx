import { useCallback, useRef, type ReactNode } from 'react';
import { useAtlas, type MobileAsideSnap } from './store';
import m from './AtlasMobile.module.css';

const COLLAPSE_THRESHOLD_PX = 72;

interface Props {
  id: 'files';
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Draggable accordion chrome for mobile asides (Files / Details). */
export default function MobileAsideSheet({ id, title, subtitle, children }: Props) {
  const snap = useAtlas((s) => s.mobileAsideSnap[id]);
  const setSnap = useAtlas((s) => s.setMobileAsideSnap);
  const dragStartY = useRef(0);
  const dragStartSnap = useRef<MobileAsideSnap>('expanded');
  const dragging = useRef(false);

  const toggle = useCallback(() => {
    setSnap(id, snap === 'collapsed' ? 'expanded' : 'collapsed');
  }, [id, setSnap, snap]);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    dragging.current = true;
    dragStartY.current = event.clientY;
    dragStartSnap.current = snap;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!dragging.current) return;
    const delta = event.clientY - dragStartY.current;
    if (dragStartSnap.current === 'expanded' && delta > COLLAPSE_THRESHOLD_PX) {
      setSnap(id, 'collapsed');
      dragging.current = false;
    } else if (dragStartSnap.current === 'collapsed' && delta < -COLLAPSE_THRESHOLD_PX) {
      setSnap(id, 'expanded');
      dragging.current = false;
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    const delta = event.clientY - dragStartY.current;
    if (Math.abs(delta) < 24) return;
    if (delta > 0) setSnap(id, 'collapsed');
    else setSnap(id, 'expanded');
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <div className={m.sheet} data-aside-id={id} data-snap={snap}>
      <div className={m.sheetHead}>
        <span
          className={m.sheetGrab}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <span className={m.sheetHeadText}>
          <span className={m.sheetTitle}>{title}</span>
          {subtitle && (
            <span className={m.sheetSubtitle} data-visible={snap === 'expanded' ? 'true' : 'false'}>
              {subtitle}
            </span>
          )}
        </span>
        <button
          type="button"
          className={m.sheetToggle}
          aria-expanded={snap === 'expanded'}
          aria-label={snap === 'collapsed' ? `Expand ${title}` : `Collapse ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            toggle();
          }}
        >
          ▾
        </button>
      </div>
      <div
        className={m.sheetBody}
        aria-hidden={snap === 'collapsed'}
        data-open={snap === 'expanded' ? 'true' : 'false'}
      >
        <div className={m.sheetBodyInner}>{children}</div>
      </div>
    </div>
  );
}