import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  captureDrop,
  ingestEntries,
  ingestFileList,
  ingestZip,
  isJsonFile,
  isZipFile,
} from './ingest';
import GitHubProjects from './GitHubProjects';
import { forgetAndLoadDemo, loadFromSource, loadSnapshot } from './loader';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

/** Routes a drop to the right reader: folder tree, single ZIP, snapshot JSON or loose files. */
export function handleDataTransfer(dataTransfer: DataTransfer) {
  const { entries } = captureDrop(dataTransfer);
  const files = Array.from(dataTransfer.files);
  const single =
    files.length === 1 && (entries.length === 0 || entries[0]!.isFile) ? files[0]! : null;
  if (single && isZipFile(single))
    return loadFromSource((onProgress) => ingestZip(single, onProgress));
  if (single && isJsonFile(single)) return loadSnapshot(single);
  if (entries.length > 0) return loadFromSource((onProgress) => ingestEntries(entries, onProgress));
  if (files.length > 0) return loadFromSource((onProgress) => ingestFileList(files, onProgress));
  return undefined;
}

/** Always-mounted hidden inputs, so the toolbar, the dialog and tests share one entry point. */
export function LoaderInputs() {
  return (
    <div className="sr-only">
      <label>
        Choose a project folder
        <input
          type="file"
          data-atlas-folder-input
          {...{ webkitdirectory: '', directory: '' }}
          multiple
          tabIndex={-1}
          onChange={(event) => {
            const list = event.currentTarget.files;
            if (list && list.length > 0) {
              const files = Array.from(list);
              void loadFromSource((onProgress) => ingestFileList(files, onProgress));
            }
            event.currentTarget.value = '';
          }}
        />
      </label>
      <label>
        Choose a ZIP archive
        <input
          type="file"
          accept=".zip,application/zip"
          data-atlas-zip-input
          tabIndex={-1}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void loadFromSource((onProgress) => ingestZip(file, onProgress));
            event.currentTarget.value = '';
          }}
        />
      </label>
      <label>
        Import an Atlas snapshot
        <input
          type="file"
          accept=".json,application/json"
          data-atlas-snapshot-input
          tabIndex={-1}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void loadSnapshot(file);
            event.currentTarget.value = '';
          }}
        />
      </label>
    </div>
  );
}

function pick(selector: string) {
  document.querySelector<HTMLInputElement>(selector)?.click();
}

export default function LoaderDialog() {
  const open = useAtlas((s) => s.loaderOpen);
  const setOpen = useAtlas((s) => s.setLoaderOpen);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    void handleDataTransfer(event.dataTransfer);
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.loader}
      aria-labelledby="atlas-loader-title"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div className={styles.loaderInner}>
        <div className={styles.loaderHead}>
          <div>
            <p className={styles.kicker}>Load a project</p>
            <h2 id="atlas-loader-title" className={styles.loaderTitle}>
              Drop your source code. Get a map.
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

        <GitHubProjects open={open} />

        <div
          className={styles.dropTarget}
          data-over={over ? 'true' : 'false'}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <svg className={styles.dropIcon} viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 30V8m0 0-8 8m8-8 8 8M8 30v6a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4v-6" />
          </svg>
          <p className={styles.dropTitle}>Drag a project folder or a .zip here</p>
          <p className={styles.dropText}>
            Dependencies, build output, and lockfiles are skipped automatically. Analysis runs in a
            Web Worker inside this tab; nothing is uploaded.
          </p>
          <div className={styles.loaderActions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => pick('[data-atlas-folder-input]')}
            >
              Choose folder
            </button>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={() => pick('[data-atlas-zip-input]')}
            >
              Choose ZIP
            </button>
          </div>
        </div>

        <div className={styles.loaderFoot}>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => pick('[data-atlas-snapshot-input]')}
          >
            Import snapshot (.atlas.json)
          </button>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => {
              setOpen(false);
              void forgetAndLoadDemo();
            }}
          >
            Load demo: this design system
          </button>
        </div>
      </div>
    </dialog>
  );
}
