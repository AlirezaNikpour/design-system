import { useEffect, useState } from 'react';

export const ATLAS_MOBILE_MQ = '(width <= 860px)';

export function useMobileAtlas(): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(ATLAS_MOBILE_MQ).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(ATLAS_MOBILE_MQ);
    const apply = () => setMobile(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  return mobile;
}