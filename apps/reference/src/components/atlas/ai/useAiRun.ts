import { useCallback, useEffect, useRef, useState } from 'react';
import { streamChat, type ChatRequest } from './client';
import { getAiSettings } from './settings';

export type AiRunPhase = 'idle' | 'consent' | 'streaming' | 'done' | 'error';

export interface AiRunState {
  phase: AiRunPhase;
  request: ChatRequest | null;
  text: string;
  error: string | null;
}

const IDLE: AiRunState = { phase: 'idle', request: null, text: '', error: null };

/** Two-step AI call: `prepare` shows the exact payload for consent, `send` streams the answer. */
export function useAiRun() {
  const [state, setState] = useState<AiRunState>(IDLE);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const prepare = useCallback((request: ChatRequest) => {
    abortRef.current?.abort();
    setState({ phase: 'consent', request, text: '', error: null });
  }, []);

  const send = useCallback(async (): Promise<string | null> => {
    const request = state.request;
    if (!request) return null;
    const controller = new AbortController();
    abortRef.current = controller;
    setState((s) => ({ ...s, phase: 'streaming', text: '', error: null }));
    try {
      const text = await streamChat(getAiSettings(), request, {
        signal: controller.signal,
        onDelta: (partial) => setState((s) => ({ ...s, text: partial })),
      });
      setState((s) => ({ ...s, phase: 'done', text }));
      return text;
    } catch (error) {
      if (controller.signal.aborted) {
        setState((s) => ({ ...s, phase: s.text ? 'done' : 'idle' }));
        return null;
      }
      const message =
        error instanceof TypeError
          ? 'Could not reach the provider. Check the base URL, your network, and that the endpoint allows browser (CORS) requests.'
          : error instanceof Error
            ? error.message
            : 'AI request failed.';
      setState((s) => ({ ...s, phase: 'error', error: message }));
      return null;
    }
  }, [state.request]);

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(IDLE);
  }, []);

  return { state, prepare, send, stop, reset };
}
