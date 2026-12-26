import { useMemo } from 'react';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { useAtlas } from './store';
import FlatOrb from './scene/FlatOrb';
import { computePerspectiveLayout } from './scene/layouts';
import styles from './Atlas.module.css';

const WIDTH = 1000;
const HEIGHT = 700;
const PAD = 48;

/** Flat version of a perspective view for browsers without WebGL. */
export default function PerspectiveMap2D({ perspectiveId }: { perspectiveId: AtlasPerspectiveId }) {
  const manifest = useAtlas((s) => s.manifest);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);

  const layout = useMemo(
    () => (manifest ? computePerspectiveLayout(manifest, perspectiveId) : null),
    [manifest, perspectiveId],
  );

  if (!manifest || !layout) return null;

  const flat =
    layout.mode === 'layers' ||
    layout.mode === 'columns' ||
    layout.mode === 'pipeline' ||
    layout.mode === 'banks' ||
    layout.mode === 'stages' ||
    layout.mode === 'wall' ||
    layout.mode === 'path' ||
    layout.mode === 'strata' ||
    layout.mode === 'board' ||
    layout.mode === 'clock' ||
    layout.mode === 'fork' ||
    layout.mode === 'bench' ||
    layout.mode === 'plan' ||
    layout.mode === 'trust' ||
    layout.mode === 'race' ||
    layout.mode === 'tempo' ||
    layout.mode === 'forge' ||
    layout.mode === 'stageset';
  const project = (x: number, y: number, z: number): [number, number] => {
    const span = Math.max(layout.span, 1);
    const vertical = flat ? y : z;
    return [
      PAD + ((x + span) / (span * 2)) * (WIDTH - PAD * 2),
      PAD + ((span - vertical) / (span * 2)) * (HEIGHT - PAD * 2),
    ];
  };

  return (
    <div className={styles.fallback}>
      <p className={styles.fallbackNote}>WebGL is unavailable, so Atlas is showing a flat map.</p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.fallbackSvg}
        role="img"
        aria-label={perspectiveId}
      >
        {layout.links.map((link, i) => {
          const a = project(link.from[0], link.from[1], link.from[2]);
          const b = project(link.to[0], link.to[1], link.to[2]);
          return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
        {layout.nodes.map((node) => {
          const [x, y] = project(node.position[0], node.position[1], node.position[2]);
          return (
            <g key={node.id}>
              <circle cx={x} cy={y} r={18 + node.radius * 3} fill={node.color} opacity={0.18} />
              <text x={x} y={y - 22} textAnchor="middle" fill="#f3f4f8" fontSize="14">
                {node.label}
              </text>
              {node.files.map((file) => {
                const [fx, fy] = project(file.position[0], file.position[1], file.position[2]);
                return (
                  <g
                    key={file.path}
                    onClick={() => select(file.path)}
                    onMouseEnter={() => setHovered(file.path)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <circle cx={fx} cy={fy} r={10} fill="transparent" />
                    <FlatOrb
                      x={fx}
                      y={fy}
                      radius={file.path === selected ? 6.4 : 5.2}
                      color={file.color}
                      selected={file.path === selected}
                    />
                    <title>{file.path}</title>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
