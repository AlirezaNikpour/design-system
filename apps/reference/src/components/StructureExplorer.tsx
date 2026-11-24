import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import styles from './StructureExplorer.module.css';

export interface StructureFile {
  path: string;
  name: string;
  dir: string;
  ext: string;
  lines: number;
  layer: string;
  componentSlug: string | null;
  folderSummary: string | null;
  imports: string[];
  dependents: string[];
}

export interface StructureEdge {
  from: string;
  to: string;
}

export interface StructureManifest {
  generatedAt: string;
  repoName: string;
  totalFiles: number;
  totalEdges: number;
  folderDescriptions: Record<string, string>;
  files: StructureFile[];
  edges: StructureEdge[];
}

interface TreeDirNode {
  kind: 'dir';
  path: string;
  name: string;
  summary: string | null;
  children: Array<TreeDirNode | TreeFileNode>;
  fileCount: number;
}

interface TreeFileNode {
  kind: 'file';
  file: StructureFile;
}

const DEFAULT_SELECTED_PATH = 'packages/components/src/blocks/MediaCard/MediaCard.astro';

const LAYER_COLUMNS: Array<{ id: string; label: string; layers: string[] }> = [
  { id: 'tokens', label: 'Tokens', layers: ['tokens'] },
  { id: 'content', label: 'Content', layers: ['content'] },
  { id: 'ui', label: 'UI Layer', layers: ['ui'] },
  { id: 'blocks', label: 'Blocks', layers: ['blocks'] },
  { id: 'sections', label: 'Sections', layers: ['sections', 'components-core'] },
  { id: 'reference', label: 'Reference App', layers: ['reference'] },
  {
    id: 'infra',
    label: 'Tooling & Scripts',
    layers: ['tooling', 'scripts', 'tests', 'ci', 'root'],
  },
];

function parseHashPath(files: readonly StructureFile[]): string {
  if (typeof window === 'undefined') return DEFAULT_SELECTED_PATH;
  const hash = window.location.hash;
  if (hash.startsWith('#path=')) {
    const candidate = decodeURIComponent(hash.slice('#path='.length));
    if (files.some((f) => f.path === candidate)) {
      return candidate;
    }
  }
  const fallback = files.find((f) => f.path === DEFAULT_SELECTED_PATH) ?? files[0];
  return fallback?.path ?? '';
}

function ancestorDirsOf(filePath: string): string[] {
  const parts = filePath.split('/');
  const dirs: string[] = [];
  for (let i = 1; i < parts.length; i += 1) {
    dirs.push(parts.slice(0, i).join('/'));
  }
  return dirs;
}

function buildDirectoryTree(
  files: readonly StructureFile[],
  folderDescriptions: Record<string, string>,
): TreeDirNode {
  const root: TreeDirNode = {
    kind: 'dir',
    path: '.',
    name: 'design-system',
    summary: folderDescriptions['.'] ?? null,
    children: [],
    fileCount: files.length,
  };

  const dirIndex = new Map<string, TreeDirNode>([['.', root]]);

  for (const file of files) {
    const segments = file.path.split('/');
    let parent = root;

    for (let i = 0; i < segments.length - 1; i += 1) {
      const dirPath = segments.slice(0, i + 1).join('/');
      let existing = dirIndex.get(dirPath);
      if (!existing) {
        existing = {
          kind: 'dir',
          path: dirPath,
          name: segments[i]!,
          summary: folderDescriptions[dirPath] ?? null,
          children: [],
          fileCount: 0,
        };
        dirIndex.set(dirPath, existing);
        parent.children.push(existing);
      }
      existing.fileCount += 1;
      parent = existing;
    }

    parent.children.push({ kind: 'file', file });
  }

  function sortNode(node: TreeDirNode) {
    node.children.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
      const aName = a.kind === 'dir' ? a.name : a.file.name;
      const bName = b.kind === 'dir' ? b.name : b.file.name;
      return aName.localeCompare(bName);
    });
    for (const child of node.children) {
      if (child.kind === 'dir') sortNode(child);
    }
  }

  sortNode(root);
  return root;
}

function accentClassForLayer(layer: string): string | undefined {
  if (layer === 'tokens') return styles.nodeAccentTokens;
  if (layer === 'content') return styles.nodeAccentContent;
  if (layer === 'ui') return styles.nodeAccentUi;
  if (layer === 'blocks') return styles.nodeAccentBlocks;
  if (layer === 'sections' || layer === 'components-core') return styles.nodeAccentSections;
  return styles.nodeAccentDefault;
}

export default function StructureExplorer({ manifest }: { manifest: StructureManifest }) {
  const [hydrated, setHydrated] = useState(false);
  const [query, setQuery] = useState('');
  const [graphScope, setGraphScope] = useState<'architecture' | 'all-connected'>('architecture');
  const [selectedPath, setSelectedPath] = useState<string>(() =>
    manifest.files.some((f) => f.path === DEFAULT_SELECTED_PATH)
      ? DEFAULT_SELECTED_PATH
      : (manifest.files[0]?.path ?? ''),
  );
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(
    () =>
      new Set([
        '.',
        'packages',
        'packages/components',
        'packages/components/src',
        'packages/components/src/blocks',
        'packages/components/src/blocks/MediaCard',
        'apps',
        'apps/reference',
      ]),
  );

  // Pan & zoom state for interactive 2D SVG Dependency Graph
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const selectPath = useCallback((nextPath: string, updateUrl = true) => {
    setSelectedPath(nextPath);
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      next.add('.');
      for (const dir of ancestorDirsOf(nextPath)) {
        next.add(dir);
      }
      return next;
    });
    if (updateUrl && typeof window !== 'undefined') {
      const encoded = `#path=${encodeURIComponent(nextPath)}`;
      if (window.location.hash !== encoded) {
        window.history.replaceState(null, '', encoded);
      }
    }
  }, []);

  useEffect(() => {
    setHydrated(true);
    const initial = parseHashPath(manifest.files);
    if (initial) {
      selectPath(initial, false);
    }

    function onHashChange() {
      const next = parseHashPath(manifest.files);
      if (next) {
        selectPath(next, false);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [manifest.files, selectPath]);

  const fileByPath = useMemo(
    () => new Map(manifest.files.map((f) => [f.path, f])),
    [manifest.files],
  );

  const selectedFile = fileByPath.get(selectedPath) ?? manifest.files[0] ?? null;

  const filteredFiles = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return manifest.files;
    return manifest.files.filter(
      (f) =>
        f.path.toLowerCase().includes(trimmed) ||
        f.layer.toLowerCase().includes(trimmed) ||
        (f.folderSummary ?? '').toLowerCase().includes(trimmed),
    );
  }, [manifest.files, query]);

  const tree = useMemo(
    () => buildDirectoryTree(filteredFiles, manifest.folderDescriptions),
    [filteredFiles, manifest.folderDescriptions],
  );

  const graphLayout = useMemo(() => {
    const allowedLayers =
      graphScope === 'architecture'
        ? new Set(['tokens', 'content', 'ui', 'blocks', 'sections', 'components-core', 'reference'])
        : null;

    const candidateFiles = filteredFiles.filter((file) => {
      const hasConnection = file.imports.length > 0 || file.dependents.length > 0;
      const isSelected = file.path === selectedPath;
      if (!hasConnection && !isSelected) return false;
      if (allowedLayers && !allowedLayers.has(file.layer) && !isSelected) return false;
      // Keep graph uncluttered in architecture view by omitting unit test / story files unless selected
      if (
        graphScope === 'architecture' &&
        (file.path.endsWith('.test.ts') || file.path.endsWith('.story.ts')) &&
        !isSelected
      ) {
        return false;
      }
      return true;
    });

    const nodeSet = new Set(candidateFiles.map((f) => f.path));
    const colWidth = 235;
    const nodeWidth = 196;
    const nodeHeight = 48;
    const rowGap = 62;
    const topMargin = 56;
    const leftMargin = 20;

    const columns: Array<{ colIndex: number; label: string; x: number }> = [];
    const positions = new Map<string, { x: number; y: number; file: StructureFile }>();
    let activeCol = 0;
    let maxRows = 1;

    for (const colDef of LAYER_COLUMNS) {
      const inCol = candidateFiles.filter((f) => colDef.layers.includes(f.layer));
      if (inCol.length === 0) continue;
      const x = leftMargin + activeCol * colWidth;
      columns.push({ colIndex: activeCol, label: colDef.label, x });
      inCol.forEach((file, rowIdx) => {
        positions.set(file.path, {
          x,
          y: topMargin + rowIdx * rowGap,
          file,
        });
      });
      if (inCol.length > maxRows) maxRows = inCol.length;
      activeCol += 1;
    }

    const edges = manifest.edges.filter((e) => nodeSet.has(e.from) && nodeSet.has(e.to));
    const canvasWidth = Math.max(760, activeCol * colWidth + leftMargin);
    const canvasHeight = Math.max(480, topMargin + maxRows * rowGap + 40);

    return {
      columns,
      positions,
      edges,
      nodeWidth,
      nodeHeight,
      canvasWidth,
      canvasHeight,
    };
  }, [filteredFiles, manifest.edges, graphScope, selectedPath]);

  function toggleDir(dirPath: string) {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('[data-graph-node]')) return;
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (event.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (event.clientY - dragRef.current.startY),
    });
  }

  function handlePointerUp() {
    dragRef.current.active = false;
  }

  function renderTreeNode(node: TreeDirNode | TreeFileNode) {
    if (node.kind === 'file') {
      const isSelected = node.file.path === selectedPath;
      return (
        <li key={node.file.path}>
          <button
            type="button"
            data-tree-path={node.file.path}
            aria-pressed={isSelected}
            onClick={() => selectPath(node.file.path)}
            className={`${styles.fileButton} ${isSelected ? styles.fileButtonSelected : ''}`}
          >
            <span>{node.file.name}</span>
            <span className={styles.fileMeta}>{node.file.lines}L</span>
          </button>
        </li>
      );
    }

    const isExpanded = query.trim().length > 0 || expandedDirs.has(node.path);

    return (
      <li key={node.path}>
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => toggleDir(node.path)}
          className={styles.dirButton}
        >
          <span className={styles.dirTitleRow}>
            <span>{isExpanded ? '▾' : '▸'}</span>
            <span>{node.name}/</span>
            <span className={styles.fileMeta}>({node.fileCount})</span>
          </span>
          {node.summary && <span className={styles.dirSummary}>{node.summary}</span>}
        </button>

        {isExpanded && node.children.length > 0 && (
          <ul className={styles.treeChildren}>{node.children.map(renderTreeNode)}</ul>
        )}
      </li>
    );
  }

  return (
    <div className={styles.explorer} data-structure-ready={hydrated ? 'true' : 'false'}>
      <div className={styles.controlsBar}>
        <div className={styles.searchWrap}>
          <label htmlFor="structure-search" className="sr-only">
            Filter repository files by path or layer
          </label>
          <input
            id="structure-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter files by path, layer, or folder summary..."
            className={styles.searchInput}
          />
          {query && (
            <button type="button" className={styles.actionBtn} onClick={() => setQuery('')}>
              Clear filter
            </button>
          )}
        </div>

        <div className={styles.buttonGroup} role="group" aria-label="Dependency graph scope">
          <button
            type="button"
            aria-pressed={graphScope === 'architecture'}
            onClick={() => setGraphScope('architecture')}
            className={`${styles.actionBtn} ${graphScope === 'architecture' ? styles.actionBtnActive : ''}`}
          >
            Architecture Core
          </button>
          <button
            type="button"
            aria-pressed={graphScope === 'all-connected'}
            onClick={() => setGraphScope('all-connected')}
            className={`${styles.actionBtn} ${graphScope === 'all-connected' ? styles.actionBtnActive : ''}`}
          >
            Full Connected Graph
          </button>
        </div>
      </div>

      <div className={styles.workspaceGrid}>
        {/* Collapsible Directory Tree View */}
        <section className={styles.panel} aria-label="Repository tree explorer">
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Tree View</h2>
            <span className={styles.panelMeta}>
              {filteredFiles.length} / {manifest.totalFiles} files
            </span>
          </div>
          <div
            className={styles.treeScroll}
            tabIndex={0}
            aria-label="Scrollable repository file tree"
          >
            {filteredFiles.length === 0 ? (
              <p className={styles.panelMeta}>No repository files match &ldquo;{query}&rdquo;.</p>
            ) : (
              <ul className={styles.treeList}>{renderTreeNode(tree)}</ul>
            )}
          </div>
        </section>

        {/* Interactive 2D SVG Dependency Graph */}
        <section className={styles.panel} aria-label="2D module dependency graph">
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>2D Dependency Graph</h2>
              <p className={styles.panelMeta}>
                {graphLayout.positions.size} nodes &bull; {graphLayout.edges.length} directed import
                edges
              </p>
            </div>
            <div className={styles.buttonGroup}>
              <button
                type="button"
                className={styles.actionBtn}
                aria-label="Zoom out graph"
                onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
              >
                Zoom -
              </button>
              <button
                type="button"
                className={styles.actionBtn}
                aria-label="Zoom in graph"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              >
                Zoom +
              </button>
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => {
                  setZoom(0.85);
                  setPan({ x: 24, y: 24 });
                }}
              >
                Reset View
              </button>
            </div>
          </div>

          <div
            role="region"
            aria-label="2D layered dependency graph showing module import direction"
            className={styles.graphViewport}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <svg
              className={styles.graphSvg}
              viewBox={`0 0 ${graphLayout.canvasWidth} ${graphLayout.canvasHeight}`}
            >
              <defs>
                <marker
                  id="arrow-base"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--color-border-strong)" />
                </marker>
                <marker
                  id="arrow-import"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--color-primary)" />
                </marker>
                <marker
                  id="arrow-dependent"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--color-success)" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {graphLayout.columns.map((col) => (
                  <text key={col.colIndex} x={col.x} y={24} className={styles.columnLabel}>
                    {col.label.toUpperCase()}
                  </text>
                ))}

                {graphLayout.edges.map((edge) => {
                  const fromPos = graphLayout.positions.get(edge.from);
                  const toPos = graphLayout.positions.get(edge.to);
                  if (!fromPos || !toPos) return null;

                  const x1 = fromPos.x;
                  const y1 = fromPos.y + graphLayout.nodeHeight / 2;
                  const x2 = toPos.x + graphLayout.nodeWidth;
                  const y2 = toPos.y + graphLayout.nodeHeight / 2;
                  const dx = Math.max(36, Math.abs(x1 - x2) * 0.45);
                  const d = `M ${x1} ${y1} C ${x1 - dx} ${y1}, ${x2 + dx} ${y2}, ${x2} ${y2}`;

                  const isOutgoing = edge.from === selectedPath;
                  const isIncoming = edge.to === selectedPath;
                  const edgeClass = isOutgoing
                    ? styles.edgeImport
                    : isIncoming
                      ? styles.edgeDependent
                      : styles.edgeBase;
                  const marker = isOutgoing
                    ? 'url(#arrow-import)'
                    : isIncoming
                      ? 'url(#arrow-dependent)'
                      : 'url(#arrow-base)';

                  return (
                    <path
                      key={`${edge.from}->${edge.to}`}
                      d={d}
                      className={edgeClass}
                      markerEnd={marker}
                    />
                  );
                })}

                {Array.from(graphLayout.positions.values()).map(({ x, y, file }) => {
                  const isSelected = file.path === selectedPath;
                  const isNeighbor =
                    Boolean(selectedFile) &&
                    (selectedFile!.imports.includes(file.path) ||
                      selectedFile!.dependents.includes(file.path));

                  return (
                    <g
                      key={file.path}
                      data-graph-node={file.path}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      transform={`translate(${x}, ${y})`}
                      className={styles.nodeGroup}
                      onClick={() => selectPath(file.path)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectPath(file.path);
                        }
                      }}
                    >
                      <rect
                        width={graphLayout.nodeWidth}
                        height={graphLayout.nodeHeight}
                        rx={8}
                        className={
                          isSelected
                            ? styles.nodeRectSelected
                            : isNeighbor
                              ? styles.nodeRectNeighbor
                              : styles.nodeRect
                        }
                      />
                      <rect
                        x={0}
                        y={0}
                        width={6}
                        height={graphLayout.nodeHeight}
                        rx={3}
                        className={accentClassForLayer(file.layer)}
                      />
                      <text x={14} y={20} className={styles.nodeTitle}>
                        {file.name.length > 21 ? `${file.name.slice(0, 19)}..` : file.name}
                      </text>
                      <text x={14} y={37} className={styles.nodeSubtitle}>
                        {file.layer} &bull; {file.lines} lines
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          <div className={styles.legendRow}>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchWarning}`} /> Tokens
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchInfo}`} /> Content
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchPrimary}`} /> UI / Imports
              edge
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchSuccess}`} /> Blocks /
              Dependents edge
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.swatchDanger}`} /> Sections
            </span>
          </div>
        </section>
      </div>

      {/* Shared Inspector Details Panel synchronized with URL hash #path=... */}
      {selectedFile && (
        <section className={styles.panel} aria-label="Selected module details">
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>File &amp; Dependency Inspector</h2>
            <span className={styles.panelMeta}>Hash state: #path={selectedFile.path}</span>
          </div>

          <div className={styles.inspectorBody}>
            <div className={styles.inspectorTop}>
              <div>
                <h3 className={styles.pathHeading}>{selectedFile.path}</h3>
                {selectedFile.folderSummary && (
                  <p className={styles.panelMeta}>{selectedFile.folderSummary}</p>
                )}
              </div>

              <div className={styles.badgeRow}>
                <span className={styles.badge}>layer: {selectedFile.layer}</span>
                <span className={styles.badge}>{selectedFile.lines} lines</span>
                {selectedFile.componentSlug && (
                  <a href={`/components/${selectedFile.componentSlug}`} className={styles.docLink}>
                    Open Component Docs &rarr;
                  </a>
                )}
              </div>
            </div>

            <div className={styles.depColumns}>
              <div>
                <strong>Imports ({selectedFile.imports.length})</strong>
                {selectedFile.imports.length === 0 ? (
                  <p className={styles.panelMeta}>No internal workspace imports.</p>
                ) : (
                  <ul className={styles.depList}>
                    {selectedFile.imports.map((imp) => (
                      <li key={imp}>
                        <button
                          type="button"
                          className={styles.depButton}
                          onClick={() => selectPath(imp)}
                        >
                          {imp}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <strong>Used By / Dependents ({selectedFile.dependents.length})</strong>
                {selectedFile.dependents.length === 0 ? (
                  <p className={styles.panelMeta}>No internal workspace dependents.</p>
                ) : (
                  <ul className={styles.depList}>
                    {selectedFile.dependents.map((dep) => (
                      <li key={dep}>
                        <button
                          type="button"
                          className={styles.depButton}
                          onClick={() => selectPath(dep)}
                        >
                          {dep}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className={styles.deferNote}>
        <strong>Scope note (2D vs. 3D view):</strong> A WebGL/Three.js 3D graph mode was
        intentionally deferred in favor of this zero-dependency SVG 2D Dependency Graph + Tree View
        so <code>/structure</code> preserves lightweight client bundles and &gt;95 static Lighthouse
        scores while still exposing full layer boundaries and import directions.
      </div>
    </div>
  );
}
