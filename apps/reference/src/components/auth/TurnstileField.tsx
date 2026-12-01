import { useEffect, useRef } from 'react';
import styles from '../../styles/Auth.module.css';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type TurnstileAPI = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'auto' | 'light' | 'dark';
      appearance?: 'always' | 'execute' | 'interaction-only';
      callback?: (token: string) => void;
      'error-callback'?: () => void;
      'expired-callback'?: () => void;
      'timeout-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

let scriptPromise: Promise<TurnstileAPI> | null = null;

function loadTurnstile(): Promise<TurnstileAPI> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile is browser-only'));
  }
  const existing = (window as Window & { turnstile?: TurnstileAPI }).turnstile;
  if (existing) return Promise.resolve(existing);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const script = existingScript ?? document.createElement('script');
    const onReady = () => {
      const api = (window as Window & { turnstile?: TurnstileAPI }).turnstile;
      if (api) resolve(api);
      else reject(new Error('Turnstile failed to load'));
    };
    script.addEventListener('load', onReady, { once: true });
    script.addEventListener(
      'error',
      () => {
        scriptPromise = null;
        reject(new Error('Turnstile failed to load'));
      },
      { once: true },
    );
    if (!existingScript) {
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    } else if ((window as Window & { turnstile?: TurnstileAPI }).turnstile) {
      onReady();
    }
  });

  return scriptPromise;
}

export default function TurnstileField({
  siteKey,
  onToken,
  resetKey,
}: {
  siteKey: string;
  onToken: (token: string | null) => void;
  resetKey?: string | number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let widgetId: string | null = null;
    let api: TurnstileAPI | null = null;

    void loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        api = turnstile;
        widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'auto',
          callback: (token) => onTokenRef.current(token),
          'error-callback': () => onTokenRef.current(null),
          'expired-callback': () => onTokenRef.current(null),
          'timeout-callback': () => onTokenRef.current(null),
        });
        widgetIdRef.current = widgetId;
      })
      .catch(() => {
        if (!cancelled) onTokenRef.current(null);
      });

    return () => {
      cancelled = true;
      onTokenRef.current(null);
      if (api && widgetId) {
        try {
          api.remove(widgetId);
        } catch {
          // Widget may already be gone if the container unmounted first.
        }
      }
      widgetIdRef.current = null;
      if (container) container.innerHTML = '';
    };
  }, [siteKey, resetKey]);

  return <div ref={containerRef} className={styles.captcha} />;
}
