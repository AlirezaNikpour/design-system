import type { AtlasFile } from '@agency/atlas';
import { useEffect } from 'react';
import { ensureSources } from '../loader';
import { useAtlas } from '../store';
import { useAtlasAccount } from '../../auth/useAtlasAccount';
import { AiAnswer, ConsentPreview } from './AiOutput';
import { buildExplainRequest } from './prompts';
import { isConfigured, useAiSettings } from './settings';
import { useAiRun } from './useAiRun';
import styles from '../Atlas.module.css';

export default function ExplainWithAi({ file }: { file: AtlasFile }) {
  const settings = useAiSettings();
  const manifest = useAtlas((s) => s.manifest);
  const openSettings = useAtlas((s) => s.setAiSettingsOpen);
  const { isAdmin } = useAtlasAccount();
  const { state, prepare, send, stop, reset } = useAiRun();

  useEffect(() => reset(), [file.path, reset]);

  const start = async () => {
    if (!manifest) return;
    if (!isAdmin) return;
    if (!isConfigured(settings)) {
      openSettings(true);
      return;
    }
    const sources = file.hasContent ? await ensureSources() : null;
    prepare(buildExplainRequest(file, manifest, sources?.[file.path] ?? null));
  };

  return (
    <section className={styles.aiBlock} aria-label="AI explanation">
      {state.phase === 'idle' && (
        <button type="button" className={styles.aiButton} onClick={() => void start()}>
          <span aria-hidden="true">✦</span> Explain with AI
          {!isConfigured(settings) && <span className={styles.aiHint}>add your key</span>}
        </button>
      )}
      {state.phase === 'consent' && state.request && (
        <ConsentPreview request={state.request} onSend={() => void send()} onCancel={reset} />
      )}
      <AiAnswer state={state} onStop={stop} />
      {(state.phase === 'done' || state.phase === 'error') && (
        <button type="button" className={styles.linkButton} onClick={reset}>
          Close AI explanation
        </button>
      )}
    </section>
  );
}
