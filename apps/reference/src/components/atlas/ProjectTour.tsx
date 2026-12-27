import {
  fileReading,
  hopReason,
  projectTrails,
  type AtlasFile,
  type AtlasManifest,
  type AtlasObservation,
} from '@agency/atlas';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtlas } from './store';
import styles from './ProjectTour.module.css';

const chapters = {
  tour: 'How it works',
  deployment: 'Deployment',
  checks: 'Checks',
};
type Chapter = keyof typeof chapters;

function question(file: AtlasFile) {
  switch (file.deliveryRole) {
    case 'pipeline':
      return 'What happens automatically?';
    case 'compose':
      return 'Which parts can talk to each other?';
    case 'recipe':
      return 'How is the app packaged?';
    case 'host':
      return 'Where can the app run?';
    case 'infrastructure':
      return 'What does the app need to run?';
  }
  if (file.observations?.some((s) => s.label === 'Incoming requests'))
    return 'Which requests arrive here?';
  if (file.observations?.some((s) => s.label === 'Outgoing request'))
    return 'What does this ask the server for?';
  if (file.role === 'test') return 'What does this check?';
  if (file.role === 'route') return 'What does someone open?';
  if (file.role === 'api') return 'How does the app answer?';
  if (file.role === 'style') return 'What shapes the look of the page?';
  if (file.role === 'data' || file.role === 'schema') return 'How is information organized?';
  return 'What does this file do?';
}

export function inspectFile(path: string) {
  const state = useAtlas.getState();
  state.select(path);
  if (window.matchMedia('(width <= 860px)').matches) state.setMobilePane('details');
  else state.setDesktopAside('right', 'expanded');
}

function Evidence({
  items,
  follow,
}: {
  items: AtlasObservation[];
  follow: (path: string) => void;
}) {
  return (
    <ul className={styles.evidence}>
      {items.map(({ label, text, path, line }, i) => (
        <li key={i}>
          <strong>{label}</strong>
          {line && <small>Line {line}</small>}
          <p>{text}</p>
          {path && (
            <button type="button" onClick={() => follow(path)}>
              Follow {path}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function FileGuide({
  file,
  follow = inspectFile,
}: {
  file: AtlasFile;
  follow?: (path: string) => void;
}) {
  const manifest = useAtlas((s) => s.manifest)!;
  const { purpose, facts, related } = useMemo(() => fileReading(manifest, file), [file, manifest]);
  return (
    <div className={styles.reading}>
      <h3>{question(file)}</h3>
      <p>{purpose}</p>
      {facts.length > 0 && <Evidence items={facts} follow={follow} />}
      {related.length > 0 && (
        <>
          <h4>How it connects</h4>
          <Evidence items={related} follow={follow} />
        </>
      )}
    </div>
  );
}

function TourDialog({
  manifest,
  initial,
  close,
}: {
  manifest: AtlasManifest;
  initial: Chapter;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const index = useAtlas((s) => s.index)!;
  const trails = useMemo(() => projectTrails(manifest), [manifest]);
  const available = (Object.keys(chapters) as Chapter[]).filter((key) => trails[key].length);
  const [chapter, setChapter] = useState(trails[initial].length ? initial : available[0]!);
  const paths = trails[chapter];
  const [path, setPath] = useState(paths[0]!);
  const [history, setHistory] = useState<string[]>([]);
  const file = index.files.get(path)!;
  const step = paths.indexOf(path);
  const previous = history.at(-1);
  const next = step >= 0 ? paths[step + 1] : null;
  const why = hopReason(manifest, previous ?? (step > 0 ? paths[step - 1] : undefined), path);
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [path, chapter]);
  function visit(to: string) {
    if (to === path || !index.files.has(to)) return;
    setHistory((h) => [...h, path]);
    setPath(to);
  }
  return createPortal(
    <dialog
      className={styles.dialog}
      ref={dialog}
      aria-label="Project tour"
      data-lenis-prevent
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <small>Project tour</small>
          <h2>{manifest.projectName}</h2>
        </div>
        <button type="button" onClick={close}>
          Close
        </button>
      </header>
      <nav aria-label="Tour chapters">
        {available.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === chapter}
            onClick={() => {
              setChapter(key);
              setPath(trails[key][0]!);
              setHistory([]);
            }}
          >
            {chapters[key]}
          </button>
        ))}
      </nav>
      <div className={styles.body}>
        <ol className={styles.rail} aria-label="Reading order">
          {paths.map((p, i) => {
            const stop = index.files.get(p)!;
            return (
              <li key={p}>
                <button
                  type="button"
                  ref={p === path ? active : undefined}
                  aria-current={p === path ? 'step' : undefined}
                  onClick={() => visit(p)}
                  title={p}
                >
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <strong>{stop.name}</strong>
                    <small>
                      {stop.deliveryRole
                        ? stop.summary
                        : stop.dir === '.'
                          ? 'Project root'
                          : stop.dir}
                    </small>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
        <article key={path} className={styles.detail} aria-live="polite">
          {step === 0 && (
            <p className={styles.intro}>
              {chapter === 'tour'
                ? manifest.story.summary
                : chapter === 'deployment'
                  ? manifest.deployment?.plan
                  : 'These files describe checks the team can run. The project files alone cannot tell us which passed.'}
            </p>
          )}
          <small>{path}</small>
          {why && <p className={styles.intro}>{why}</p>}
          <FileGuide file={file} follow={visit} />
        </article>
      </div>
      <footer>
        <button
          type="button"
          disabled={!previous && step <= 0}
          onClick={() => {
            setPath(previous ?? paths[step - 1]!);
            setHistory((h) => h.slice(0, -1));
          }}
        >
          ← Back
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            inspectFile(path);
          }}
        >
          Open file
        </button>
        {next ? (
          <button type="button" className={styles.primary} onClick={() => visit(next)}>
            Next →
          </button>
        ) : (
          <button type="button" className={styles.primary} onClick={close}>
            Done
          </button>
        )}
      </footer>
    </dialog>,
    document.body,
  );
}

export default function ProjectTour({ deploymentOnly = false }: { deploymentOnly?: boolean }) {
  const manifest = useAtlas((s) => s.manifest);
  const [open, setOpen] = useState<Chapter | null>(null);
  if (!manifest?.files.length) return null;
  return (
    <>
      {!deploymentOnly && (
        <button type="button" className={styles.start} onClick={() => setOpen('tour')}>
          Project tour →
        </button>
      )}
      {!!manifest.deployment?.targets.length && (
        <button type="button" className={styles.start} onClick={() => setOpen('deployment')}>
          Deployment
        </button>
      )}
      {open && <TourDialog initial={open} manifest={manifest} close={() => setOpen(null)} />}
    </>
  );
}
