import { useSyncExternalStore } from 'react';

export type AiProvider = 'openai' | 'anthropic' | 'compatible';

export interface AiSettings {
  provider: AiProvider;
  model: string;
  apiKey: string;
  baseUrl: string;
  /** Persist in localStorage instead of sessionStorage. */
  remember: boolean;
}

export const PROVIDER_DEFAULTS: Record<
  AiProvider,
  { label: string; model: string; baseUrl: string }
> = {
  openai: { label: 'OpenAI', model: 'gpt-4.1-mini', baseUrl: 'https://api.openai.com/v1' },
  anthropic: {
    label: 'Anthropic',
    model: 'claude-3-5-haiku-latest',
    baseUrl: 'https://api.anthropic.com',
  },
  compatible: { label: 'OpenAI-compatible', model: '', baseUrl: 'http://localhost:11434/v1' },
};

const STORAGE_KEY = 'agency-atlas-ai';

const EMPTY: AiSettings = {
  provider: 'openai',
  model: PROVIDER_DEFAULTS.openai.model,
  apiKey: '',
  baseUrl: PROVIDER_DEFAULTS.openai.baseUrl,
  remember: false,
};

let current: AiSettings | null = null;
const listeners = new Set<() => void>();

function read(storage: Storage | undefined): AiSettings | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    if (!parsed.provider || !(parsed.provider in PROVIDER_DEFAULTS)) return null;
    return { ...EMPTY, ...parsed };
  } catch {
    return null;
  }
}

export function getAiSettings(): AiSettings {
  if (current) return current;
  if (typeof window === 'undefined') return EMPTY;
  current = read(window.sessionStorage) ?? read(window.localStorage) ?? EMPTY;
  return current;
}

/** Keys live in sessionStorage unless the user opts into remembering them on this device. */
export function saveAiSettings(next: AiSettings) {
  current = next;
  try {
    const payload = JSON.stringify(next);
    if (next.remember) {
      window.localStorage.setItem(STORAGE_KEY, payload);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, payload);
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage blocked: settings still work for this page view
  }
  listeners.forEach((fn) => fn());
}

export function clearAiSettings() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored
  }
  current = { ...EMPTY };
  listeners.forEach((fn) => fn());
}

export function isConfigured(settings: AiSettings) {
  const needsKey = settings.provider !== 'compatible';
  return Boolean(
    settings.model.trim() && settings.baseUrl.trim() && (!needsKey || settings.apiKey.trim()),
  );
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getAiSettings,
    () => EMPTY,
  );
}

export function endpointHost(settings: AiSettings) {
  try {
    return new URL(settings.baseUrl).host;
  } catch {
    return settings.baseUrl;
  }
}
