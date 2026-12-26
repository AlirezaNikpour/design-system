import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useAtlas } from '../store';
import { useAtlasAccount } from '../../auth/useAtlasAccount';
import {
  clearAiSettings,
  getAiSettings,
  PROVIDER_DEFAULTS,
  saveAiSettings,
  type AiProvider,
  type AiSettings,
} from './settings';
import styles from '../Atlas.module.css';

export default function AiSettingsDialog() {
  const open = useAtlas((s) => s.aiSettingsOpen);
  const setOpen = useAtlas((s) => s.setAiSettingsOpen);
  const { isAdmin } = useAtlasAccount();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<AiSettings>(getAiSettings);

  useEffect(() => {
    if (!isAdmin && open) setOpen(false);
  }, [isAdmin, open, setOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && isAdmin) {
      setDraft(getAiSettings());
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, isAdmin]);

  const update = (patch: Partial<AiSettings>) => setDraft((d) => ({ ...d, ...patch }));

  const changeProvider = (provider: AiProvider) =>
    update({
      provider,
      model: PROVIDER_DEFAULTS[provider].model,
      baseUrl: PROVIDER_DEFAULTS[provider].baseUrl,
    });

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    saveAiSettings({
      ...draft,
      apiKey: draft.apiKey.trim(),
      model: draft.model.trim(),
      baseUrl: draft.baseUrl.trim(),
    });
    setOpen(false);
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.settingsDialog}
      aria-labelledby="atlas-ai-title"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <form className={styles.settingsForm} onSubmit={onSubmit}>
        <div className={styles.loaderHead}>
          <div>
            <p className={styles.kicker}>Optional</p>
            <h2 id="atlas-ai-title" className={styles.loaderTitle}>
              AI explanations
            </h2>
          </div>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => setOpen(false)}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <p className={styles.muted}>
          Atlas already explains every file without AI. Add your own key to get deeper explanations
          and answers. Requests go directly from this browser to the provider; this site never sees
          your key or code.
        </p>

        <label className={styles.field}>
          <span>Provider</span>
          <select
            value={draft.provider}
            onChange={(event) => changeProvider(event.currentTarget.value as AiProvider)}
          >
            {(Object.keys(PROVIDER_DEFAULTS) as AiProvider[]).map((id) => (
              <option key={id} value={id}>
                {PROVIDER_DEFAULTS[id].label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Model</span>
          <input
            value={draft.model}
            onChange={(event) => update({ model: event.currentTarget.value })}
            placeholder="model id"
            spellCheck={false}
            required
          />
        </label>
        <label className={styles.field}>
          <span>API key {draft.provider === 'compatible' && '(optional for local servers)'}</span>
          <input
            type="password"
            value={draft.apiKey}
            onChange={(event) => update({ apiKey: event.currentTarget.value })}
            autoComplete="off"
            spellCheck={false}
            required={draft.provider !== 'compatible'}
          />
        </label>
        <label className={styles.field}>
          <span>Base URL</span>
          <input
            type="url"
            value={draft.baseUrl}
            onChange={(event) => update({ baseUrl: event.currentTarget.value })}
            spellCheck={false}
            required
          />
        </label>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={draft.remember}
            onChange={(event) => update({ remember: event.currentTarget.checked })}
          />
          Remember on this device (localStorage). Otherwise the key is forgotten when you close the
          tab.
        </label>

        <div className={styles.consentActions}>
          <button type="submit" className={styles.primaryButtonSm}>
            Save
          </button>
          <button
            type="button"
            className={styles.ghostButtonSm}
            onClick={() => {
              clearAiSettings();
              setDraft(getAiSettings());
            }}
          >
            Forget key
          </button>
        </div>
      </form>
    </dialog>
  );
}
