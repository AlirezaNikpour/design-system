import type { ChatRequest } from './client';
import { describePayload } from './prompts';
import { endpointHost, PROVIDER_DEFAULTS, useAiSettings } from './settings';
import type { AiRunState } from './useAiRun';
import styles from '../Atlas.module.css';

interface ConsentProps {
  request: ChatRequest;
  onSend: () => void;
  onCancel: () => void;
}

/** Shows exactly what will leave the browser, and where it goes, before anything is sent. */
export function ConsentPreview({ request, onSend, onCancel }: ConsentProps) {
  const settings = useAiSettings();
  const payload = describePayload(request);
  return (
    <div className={styles.consent} role="group" aria-label="Review what will be sent">
      <p className={styles.consentTitle}>
        Send {payload.length.toLocaleString('en-US')} characters to{' '}
        <strong>{PROVIDER_DEFAULTS[settings.provider].label}</strong> ({endpointHost(settings)})
        using <code>{settings.model}</code>?
      </p>
      <details className={styles.consentDetails} open>
        <summary>Exactly what will be sent</summary>
        <pre className={styles.consentPayload} tabIndex={0} data-lenis-prevent>
          {payload}
        </pre>
      </details>
      <div className={styles.consentActions}>
        <button type="button" className={styles.primaryButtonSm} onClick={onSend}>
          Send
        </button>
        <button type="button" className={styles.ghostButtonSm} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Renders streamed plain text; never injects HTML from the model. */
export function AiAnswer({ state, onStop }: { state: AiRunState; onStop: () => void }) {
  if (state.phase === 'error') {
    return (
      <p className={styles.aiError} role="alert">
        {state.error}
      </p>
    );
  }
  if (state.phase !== 'streaming' && state.phase !== 'done') return null;
  return (
    <div className={styles.aiAnswer} aria-live="polite" aria-busy={state.phase === 'streaming'}>
      {state.text ? (
        state.text.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)
      ) : (
        <p className={styles.muted}>Thinking…</p>
      )}
      {state.phase === 'streaming' && (
        <button type="button" className={styles.ghostButtonSm} onClick={onStop}>
          Stop
        </button>
      )}
    </div>
  );
}
