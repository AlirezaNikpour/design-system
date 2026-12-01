import { useMemo } from 'react';
import { useAtlas } from './store';
import { computeTree2DLayout } from './scene/layouts';
import styles from './Atlas.module.css';

/** Flat icicle tree for the Tree view when 3D is hard to read or WebGL is off. */
export default function TreeMap2D() {
  const manifest = useAtlas((s) => s.manifest);
  const index = useAtlas((s) => s.index);
  const expanded = useAtlas((s) => s.expanded);
  const treeDensity = useAtlas((s) => s.treeDensity);
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const toggleFolder = useAtlas((s) => s.toggleFolder);
  const setHovered = useAtlas((s) => s.setHovered);

  const layout = useMemo(() => {
    if (!index || !manifest) return null;
    return computeTree2DLayout(index, expanded, manifest.projectName, treeDensity);
  }, [index, expanded, manifest, treeDensity]);

  if (!layout) return null;
  const { nodes, width, height } = layout;
  const byPath = new Map(nodes.map((n) => [n.path, n]));

  return (
    <div className={styles.treeMap} data-atlas-tree-map>
      <p className={styles.treeMapNote}>
        Horizontal icicle map — depth flows left to right. Synced with the file list.
      </p>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={styles.treeMapSvg}
        role="img"
        aria-label="Folder icicle map"
      >
        {nodes.map((node) => {
          const parent = node.parent ? byPath.get(node.parent) : undefined;
          const on =
            selected === node.path ||
            hovered === node.path ||
            (selected?.startsWith(`${node.path}/`) && node.kind === 'folder');
          return (
            <g key={node.path}>
              {parent && (
                <line
                  className={styles.treeMapLink}
                  x1={parent.x + parent.width}
                  y1={parent.y + parent.height / 2}
                  x2={node.x}
                  y2={node.y + node.height / 2}
                  data-on={on ? 'true' : 'false'}
                />
              )}
              <rect
                className={styles.treeMapCell}
                data-kind={node.kind}
                data-on={on ? 'true' : 'false'}
                x={node.x}
                y={node.y}
                width={node.width}
                height={node.height}
                fill={node.color}
                rx={node.kind === 'folder' ? 4 : 3}
                onClick={() => {
                  if (node.kind === 'folder') toggleFolder(node.path);
                  select(node.path);
                }}
                onMouseEnter={() => setHovered(node.path)}
                onMouseLeave={() => setHovered(null)}
              />
              <text
                className={styles.treeMapLabel}
                x={node.x + 8}
                y={node.y + Math.min(14, node.height - 4)}
                pointerEvents="none"
              >
                {node.name.length > 22 ? `${node.name.slice(0, 20)}…` : node.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}