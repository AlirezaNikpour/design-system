import { useState, type SubmitEvent } from 'react';
import { useAtlas } from '../store';
import { useAtlasAccount } from '../../auth/useAtlasAccount';
import { AiAnswer, ConsentPreview } from './AiOutput';
import { buildAskRequest } from './prompts';
import { isConfigured, useAiSettings } from './settings';
import { useAiRun } from './useAiRun';
import styles from '../Atlas.module.css';

const SUGGESTIONS = [
  'How do I add a new page?',
  'Where does the content come from?',
  'What should I read first to start contributing?',
  'What looks risky or worth refactoring?',
];

export default function AskPanel() {
  const settings = useAiSettings();
  const manifest = useAtlas((s) => s.manifest);
  const index = useAtlas((s) => s.index);
  const selected = useAtlas((s) => s.selected);
  const openSettings = useAtlas((s) => s.setAiSettingsOpen);
  const { isAdmin } = useAtlasAccount();
  const [question, setQuestion] = useState('');
  const [includeSelection, setIncludeSelection] = useState(true);
  const [history, setHistory] = useState<Array<{ question: string; answer: string }>>([]);
  const [pending, setPending] = useState<string | null>(null);
  const { state, prepare, send, stop, reset } = useAiRun();
  const selectedFile = selected ? (index?.files.get(selected) ?? null) : null;
  const configured = isConfigured(settings);

  const ask = (text: string) => {
    if (!manifest || !text.trim()) return;
    if (!isAdmin) return;
    if (!configured) {
      openSettings(true);
      return;
    }
    setPending(text.trim());
    prepare(
      buildAskRequest(text.trim(), manifest, includeSelection ? selectedFile : null, history),
    );
  };

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    ask(question);
  };

  const onSend = async () => {
    const answer = await send();
    if (answer && pending) {
      setHistory((h) => [...h, { question: pending, answer }]);
      setQuestion('');
      setPending(null);
      reset();
    }
  };

  return (
    <div className={styles.ask} data-lenis-prevent>
      <header className={styles.inspectorHead}>
        <p className={styles.kicker}>Ask about this project</p>
        <h2 className={styles.inspectorTitle}>Your own AI guide</h2>
      </header>
      <p className={styles.muted}>
        {isAdmin ? (
          <>
            Uses your own API key, straight from this browser. Every request shows exactly what will
            be sent before it leaves.{' '}
            <button type="button" className={styles.linkButton} onClick={() => openSettings(true)}>
              {configured ? 'AI settings' : 'Add a key'}
            </button>
          </>
        ) : (
          'AI keys and provider settings are limited to the administrator account. Built-in file explanations still work without a key.'
        )}
      </p>

      {history.map((turn, i) => (
        <div key={i} className={styles.turn}>
          <p className={styles.turnQuestion}>{turn.question}</p>
          <div className={styles.aiAnswer}>
            {turn.answer.split(/\n{2,}/).map((para, j) => (
              <p key={j}>{para}</p>
            ))}
          </div>
        </div>
      ))}

      {state.phase === 'consent' && state.request && (
        <ConsentPreview
          request={state.request}
          onSend={() => void onSend()}
          onCancel={() => {
            reset();
            setPending(null);
          }}
        />
      )}
      {pending && state.phase !== 'consent' && <p className={styles.turnQuestion}>{pending}</p>}
      <AiAnswer state={state} onStop={stop} />

      {isAdmin ? (
        <>
          <form className={styles.askForm} onSubmit={onSubmit}>
            <label htmlFor="atlas-ask" className="sr-only">
              Question about the project
            </label>
            <textarea
              id="atlas-ask"
              className={styles.askInput}
              rows={3}
              value={question}
              placeholder="e.g. Where would I change the footer links?"
              onChange={(event) => setQuestion(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) ask(question);
              }}
            />
            {selectedFile && (
              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={includeSelection}
                  onChange={(event) => setIncludeSelection(event.currentTarget.checked)}
                />
                Include context about {selectedFile.name}
              </label>
            )}
            <button
              type="submit"
              className={styles.primaryButtonSm}
              disabled={!question.trim() || state.phase === 'streaming'}
            >
              Review &amp; ask
            </button>
          </form>

          <ul className={styles.chipList} aria-label="Suggested questions">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  className={styles.chipButton}
                  onClick={() => {
                    setQuestion(s);
                    ask(s);
                  }}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
