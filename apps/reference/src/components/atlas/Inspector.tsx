import { ROLE_META, type AtlasFile, type AtlasFolder } from '@agency/atlas';
import { lazy, Suspense, useEffect, useState } from 'react';
import { roleColor } from '../../lib/role-colors';
import ExplainWithAi from './ai/ExplainWithAi';
import { ensureSources } from './loader';
import { useAtlas } from './store';
import { useAtlasAccount } from '../auth/useAtlasAccount';
import styles from './Atlas.module.css';

const CodePreview = lazy(() => import('./CodePreview'));

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function PathList({ title, paths, empty }: { title: string; paths: string[]; empty: string }) {
  const select = useAtlas((s) => s.select);
  const index = useAtlas((s) => s.index);
  const setHovered = useAtlas((s) => s.setHovered);
  return (
    <section className={styles.block}>
      <h3 className={styles.blockTitle}>
        {title} <span className={styles.count}>{paths.length}</span>
      </h3>
      {paths.length === 0 ? (
        <p className={styles.muted}>{empty}</p>
      ) : (
        <ul className={styles.linkList}>
          {paths.slice(0, 40).map((path) => {
            const file = index?.files.get(path);
            return (
              <li key={path}>
                <button
                  type="button"
                  className={styles.pathButton}
                  onClick={() => select(path)}
                  onMouseEnter={() => setHovered(path)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span
                    className={styles.dot}
                    style={{ backgroundColor: roleColor(file?.role ?? 'other') }}
                    aria-hidden="true"
                  />
                  <span className={styles.pathText}>{path}</span>
                </button>
              </li>
            );
          })}
          {paths.length > 40 && <li className={styles.muted}>…and {paths.length - 40} more</li>}
        </ul>
      )}
    </section>
  );
}

function SourceBlock({ file }: { file: AtlasFile }) {
  const sources = useAtlas((s) => s.sources);
  const sourcesUrl = useAtlas((s) => s.sourcesUrl);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const code = sources?.[file.path];
  const available = file.hasContent && (sources !== null || sourcesUrl !== null);

  useEffect(() => setOpen(false), [file.path]);

  if (!available) {
    return (
      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Source</h3>
        <p className={styles.muted}>
          {file.hasContent
            ? 'Snapshots contain the analysis only, not source code.'
            : 'Binary or oversized file; content was not read.'}
        </p>
      </section>
    );
  }

  return (
    <section className={styles.block}>
      <div className={styles.blockHead}>
        <h3 className={styles.blockTitle}>Source</h3>
        <button
          type="button"
          className={styles.ghostButtonSm}
          aria-expanded={open}
          onClick={async () => {
            if (!open && !code) {
              setLoading(true);
              await ensureSources();
              setLoading(false);
            }
            setOpen((value) => !value);
          }}
        >
          {loading ? 'Loading…' : open ? 'Hide source' : 'Show source'}
        </button>
      </div>
      <div className={styles.surfaceReveal} data-open={open || undefined}>
        <div className={styles.surfaceRevealInner}>
          {loading ? (
            <p className={styles.muted}>Loading…</p>
          ) : code !== undefined ? (
            <Suspense fallback={<p className={styles.muted}>Loading editor…</p>}>
              <div className={styles.codeWrap}>
                <CodePreview path={file.path} code={code} />
              </div>
            </Suspense>
          ) : open ? (
            <p className={styles.muted}>Source is not available for this file.</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function FileDetails({ file }: { file: AtlasFile }) {
  const select = useAtlas((s) => s.select);
  const { isAdmin } = useAtlasAccount();
  const meta = ROLE_META[file.role];
  return (
    <>
      <header className={styles.inspectorHead}>
        <span
          className={styles.roleBadge}
          style={{ color: roleColor(file.role), borderColor: roleColor(file.role) }}
        >
          <span
            className={styles.dot}
            style={{ backgroundColor: roleColor(file.role) }}
            aria-hidden="true"
          />
          {meta.label}
        </span>
        <h2 className={styles.inspectorTitle}>{file.name}</h2>
        <p className={styles.inspectorPath}>{file.path}</p>
      </header>

      {file.route && (
        <div className={styles.routeCard}>
          <span className={styles.routeLabel}>URL</span>
          <code className={styles.routeValue}>{file.route}</code>
          {file.routeVia && (
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => select(file.routeVia)}
            >
              Registered by {file.routeVia.split('/').pop()}
            </button>
          )}
        </div>
      )}

      <p className={styles.explanation}>{file.explanation}</p>

      <dl className={styles.stats}>
        <div>
          <dt>Lines</dt>
          <dd>{file.lines.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Size</dt>
          <dd>{formatBytes(file.size)}</dd>
        </div>
        <div>
          <dt>Imports</dt>
          <dd>{file.imports.length}</dd>
        </div>
        <div>
          <dt>Used by</dt>
          <dd>{file.dependents.length}</dd>
        </div>
      </dl>

      {file.docsHref && (
        <div className={styles.inspectorActions}>
          <a href={file.docsHref} className={styles.primaryButtonSm}>
            Open Component Docs →
          </a>
        </div>
      )}
      {isAdmin ? <ExplainWithAi file={file} /> : null}

      <p className={styles.roleHint}>
        <strong>{meta.label}:</strong> {meta.description}
      </p>

      <PathList title="Imports" paths={file.imports} empty="Imports nothing inside the project." />
      <PathList title="Used by" paths={file.dependents} empty="No other file imports this one." />

      {file.externalImports.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>
            Packages <span className={styles.count}>{file.externalImports.length}</span>
          </h3>
          <ul className={styles.chipList}>
            {file.externalImports.map((pkg) => (
              <li key={pkg} className={styles.chip}>
                {pkg}
              </li>
            ))}
          </ul>
        </section>
      )}

      {file.exportsList.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>
            Exports <span className={styles.count}>{file.exportsList.length}</span>
          </h3>
          <ul className={styles.chipList}>
            {file.exportsList.slice(0, 30).map((name) => (
              <li key={name} className={styles.chip}>
                {name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <SourceBlock file={file} />
    </>
  );
}

function FolderDetails({ folder }: { folder: AtlasFolder }) {
  const index = useAtlas((s) => s.index);
  const children = index?.children.get(folder.path);
  return (
    <>
      <header className={styles.inspectorHead}>
        <span
          className={styles.roleBadge}
          style={{
            color: roleColor(folder.dominantRole),
            borderColor: roleColor(folder.dominantRole),
          }}
        >
          Folder · mostly {ROLE_META[folder.dominantRole].label.toLowerCase()}
        </span>
        <h2 className={styles.inspectorTitle}>{folder.name}/</h2>
        <p className={styles.inspectorPath}>{folder.path}</p>
      </header>
      <p className={styles.explanation}>{folder.explanation}</p>
      <dl className={styles.stats}>
        <div>
          <dt>Files</dt>
          <dd>{folder.fileCount}</dd>
        </div>
        <div>
          <dt>Lines</dt>
          <dd>{folder.totalLines.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Depth</dt>
          <dd>{folder.depth}</dd>
        </div>
      </dl>
      {children && (
        <>
          <PathList title="Subfolders" paths={children.folders} empty="No subfolders." />
          <PathList title="Files" paths={children.files} empty="No files directly inside." />
        </>
      )}
    </>
  );
}

export default function Inspector() {
  const index = useAtlas((s) => s.index);
  const selected = useAtlas((s) => s.selected);
  const file = selected ? index?.files.get(selected) : undefined;
  const folder = selected && !file ? index?.folders.get(selected) : undefined;

  return (
    <div
      className={styles.inspector}
      aria-label="Selected module details"
      role="region"
      data-lenis-prevent
    >
      {file ? (
        <FileDetails file={file} />
      ) : folder ? (
        <FolderDetails folder={folder} />
      ) : (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>Pick anything.</p>
          <p className={styles.muted}>
            Click a star in the 3D view or a file in the tree to see what it does, what it imports
            and who uses it.
          </p>
        </div>
      )}
    </div>
  );
}
