import { useSyncExternalStore } from 'react';

export const ATLAS_MOBILE_MQ = '(width <= 860px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(ATLAS_MOBILE_MQ);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** False while hydrating, because the server always renders the desktop layout. */
export function useMobileAtlas(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(ATLAS_MOBILE_MQ).matches,
    () => false,
  );
}
