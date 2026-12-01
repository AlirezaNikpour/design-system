import { useEffect } from 'react';
import { useAtlas } from './store';

/** Below this width, desktop asides auto-collapse to give the stage more room. */
export const ATLAS_DESKTOP_COMPACT_MQ = '(width <= 1240px)';

/** Wider breakpoint to re-expand asides (hysteresis avoids flicker at the edge). */
export const ATLAS_DESKTOP_SPACIOUS_MQ = '(width >= 1320px)';

export function useDesktopAsideLayout(desktop: boolean) {
  const setDesktopAside = useAtlas((s) => s.setDesktopAside);

  useEffect(() => {
    if (!desktop) return;
    const compact = window.matchMedia(ATLAS_DESKTOP_COMPACT_MQ);
    const spacious = window.matchMedia(ATLAS_DESKTOP_SPACIOUS_MQ);

    const apply = () => {
      if (compact.matches) {
        setDesktopAside('left', 'collapsed');
        setDesktopAside('right', 'collapsed');
      } else if (spacious.matches) {
        setDesktopAside('left', 'expanded');
        setDesktopAside('right', 'expanded');
      }
    };

    apply();
    compact.addEventListener('change', apply);
    spacious.addEventListener('change', apply);
    return () => {
      compact.removeEventListener('change', apply);
      spacious.removeEventListener('change', apply);
    };
  }, [desktop, setDesktopAside]);
}