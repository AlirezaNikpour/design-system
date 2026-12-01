import { ROLE_META } from '@agency/atlas';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { roleColor } from '../../lib/role-colors';
import { useAtlas, type AtlasIndex } from './store';
import styles from './Atlas.module.css';

interface Row {
  path: string;
  name: string;
  kind: 'folder' | 'file';
  level: number;
  parent: string;
  setSize: number;
  posInSet: number;
  color: string;
  meta: string;
}

function flatten(index: AtlasIndex, expanded: Set<string>): Row[] {
  const rows: Row[] = [];
  const walk = (folder: string, level: number) => {
    const entry = index.children.get(folder);
    if (!entry) return;
    const size = entry.folders.length + entry.files.length;
    let pos = 0;
    for (const path of entry.folders) {
      pos += 1;
      const info = index.folders.get(path);
      rows.push({
        path,
        name: info?.name ?? path,
        kind: 'folder',
        level,
        parent: folder,
        setSize: size,
        posInSet: pos,
        color: roleColor(info?.dominantRole ?? 'other'),
        meta: `${info?.fileCount ?? 0}`,
      });
      if (expanded.has(path)) walk(path, level + 1);
    }
    for (const path of entry.files) {
      pos += 1;
      const file = index.files.get(path);
      rows.push({
        path,
        name: file?.name ?? path,
        kind: 'file',
        level,
        parent: folder,
        setSize: size,
        posInSet: pos,
        color: roleColor(file?.role ?? 'other'),
        meta: file ? ROLE_META[file.role].label : '',
      });
    }
  };
  walk('.', 1);
  return rows;
}

export default function TreeList() {
  const manifest = useAtlas((s) => s.manifest);
  const index = useAtlas((s) => s.index);
  const expanded = useAtlas((s) => s.expanded);
  const selected = useAtlas((s) => s.selected);
  const query = useAtlas((s) => s.query);
  const setQuery = useAtlas((s) => s.setQuery);
  const select = useAtlas((s) => s.select);
  const toggleFolder = useAtlas((s) => s.toggleFolder);
  const setHovered = useAtlas((s) => s.setHovered);
  const [focused, setFocused] = useState<string | null>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const moveFocus = useRef(false);

  const rows = useMemo(() => (index ? flatten(index, expanded) : []), [index, expanded]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !manifest) return null;
    return manifest.files
      .filter(
        (f) =>
          f.path.toLowerCase().includes(q) ||
          f.role.includes(q) ||
          (f.route ?? '').toLowerCase().includes(q) ||
          f.summary.toLowerCase().includes(q),
      )
      .slice(0, 150);
  }, [manifest, query]);

  const activePath =
    focused && rows.some((r) => r.path === focused) ? focused : (selected ?? rows[0]?.path ?? null);

  const view = useAtlas((s) => s.view);

  useEffect(() => {
    if (!selected) return;
    const el = rowRefs.current.get(selected);
    el?.scrollIntoView({ block: 'nearest', behavior: view === 'tree' ? 'smooth' : 'auto' });
  }, [selected, view]);

  useEffect(() => {
    if (!selected) return;
    rowRefs.current.get(selected)?.scrollIntoView({ block: 'nearest' });
  }, [selected, rows]);

  useEffect(() => {
    if (!moveFocus.current || !focused) return;
    moveFocus.current = false;
    rowRefs.current.get(focused)?.focus();
  }, [focused, rows]);

  const focusRow = (path: string | undefined) => {
    if (!path) return;
    moveFocus.current = true;
    setFocused(path);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const current = rows.findIndex((r) => r.path === activePath);
    const row = rows[current];
    if (!row) return;
    switch (event.key) {
      case 'ArrowDown':
        focusRow(rows[current + 1]?.path);
        break;
      case 'ArrowUp':
        focusRow(rows[current - 1]?.path);
        break;
      case 'Home':
        focusRow(rows[0]?.path);
        break;
      case 'End':
        focusRow(rows[rows.length - 1]?.path);
        break;
      case 'ArrowRight':
        if (row.kind === 'folder') {
          if (!expanded.has(row.path)) toggleFolder(row.path, true);
          else
            focusRow(
              rows[current + 1]?.level === row.level + 1 ? rows[current + 1]?.path : undefined,
            );
        }
        break;
      case 'ArrowLeft':
        if (row.kind === 'folder' && expanded.has(row.path)) toggleFolder(row.path, false);
        else if (row.parent !== '.') focusRow(row.parent);
        break;
      case 'Enter':
      case ' ':
        select(row.path);
        if (row.kind === 'folder' && event.key === 'Enter') toggleFolder(row.path);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  if (!manifest || !index) {
    return (
      <div className={styles.treePanel}>
        <p className={styles.treeEmpty}>Load a project to browse its files here.</p>
      </div>
    );
  }

  return (
    <div className={styles.treePanel}>
      <div className={styles.searchWrap}>
        <label htmlFor="atlas-search" className="sr-only">
          Search files
        </label>
        <input
          id="atlas-search"
          type="search"
          className={styles.search}
          placeholder="Search files, roles, routes…"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button
            type="button"
            className={styles.searchClear}
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      <div className={styles.treeScroll} data-lenis-prevent>
        {matches ? (
          <>
            <p className={styles.treeCount} aria-live="polite">
              {matches.length === 0
                ? `No files match “${query}”.`
                : `${matches.length}${matches.length === 150 ? '+' : ''} matching files`}
            </p>
            <ul key={query} className={styles.resultList} aria-label="Search results">
              {matches.map((file) => (
                <li key={file.path}>
                  <button
                    type="button"
                    className={styles.resultItem}
                    data-tree-path={file.path}
                    aria-pressed={selected === file.path}
                    onClick={() => select(file.path)}
                    onMouseEnter={() => setHovered(file.path)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <span
                      className={styles.dot}
                      style={{ backgroundColor: roleColor(file.role) }}
                      aria-hidden="true"
                    />
                    <span className={styles.resultText}>
                      <span className={styles.resultName}>{file.name}</span>
                      <span className={styles.resultPath}>{file.path}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ul role="tree" aria-label="Project files" className={styles.tree} onKeyDown={onKeyDown}>
            {rows.map((row) => {
              const isOpen = row.kind === 'folder' && expanded.has(row.path);
              return (
                <li
                  key={row.path}
                  ref={(el) => {
                    if (el) rowRefs.current.set(row.path, el);
                    else rowRefs.current.delete(row.path);
                  }}
                  role="treeitem"
                  aria-level={row.level}
                  aria-setsize={row.setSize}
                  aria-posinset={row.posInSet}
                  aria-expanded={row.kind === 'folder' ? isOpen : undefined}
                  aria-selected={selected === row.path}
                  tabIndex={row.path === activePath ? 0 : -1}
                  data-tree-path={row.path}
                  className={styles.treeItem}
                  style={{
                    paddingLeft: `calc(${row.level - 1} * var(--ref-space-4) + var(--ref-space-2))`,
                  }}
                  onClick={() => {
                    setFocused(row.path);
                    select(row.path);
                    if (row.kind === 'folder') toggleFolder(row.path);
                  }}
                  onFocus={() => setFocused(row.path)}
                  onMouseEnter={() => row.kind === 'file' && setHovered(row.path)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span
                    className={styles.twisty}
                    data-open={isOpen ? 'true' : 'false'}
                    aria-hidden="true"
                  >
                    {row.kind === 'folder' ? '▸' : ''}
                  </span>
                  <span
                    className={row.kind === 'folder' ? styles.folderDot : styles.dot}
                    style={{ backgroundColor: row.color }}
                    aria-hidden="true"
                  />
                  <span className={styles.treeName}>{row.name}</span>
                  <span className={styles.treeMeta}>{row.meta}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
