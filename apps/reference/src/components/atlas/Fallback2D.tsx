import { useMemo } from 'react';
import { roleColor } from '../../lib/role-colors';
import FlatOrb from './scene/FlatOrb';
import { fileOrbScale } from './scene/orbs';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

const WIDTH = 1000;
const HEIGHT = 700;
const PAD = 40;

/** 2D projection of the galaxy for browsers without WebGL. */
export default function Fallback2D() {
  const manifest = useAtlas((s) => s.manifest);
  const index = useAtlas((s) => s.index);
  const positions = useAtlas((s) => s.positions);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);

  const projected = useMemo(() => {
    if (!manifest || !positions) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < manifest.files.length; i += 1) {
      // Mix in depth so clusters stacked along z stay apart
      const x = positions[i * 3]! + positions[i * 3 + 2]! * 0.35;
      const y = positions[i * 3 + 1]!;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const sx = (WIDTH - PAD * 2) / Math.max(maxX - minX, 1);
    const sy = (HEIGHT - PAD * 2) / Math.max(maxY - minY, 1);
    const s = Math.min(sx, sy);
    const point = (i: number): [number, number] => [
      PAD + (positions[i * 3]! + positions[i * 3 + 2]! * 0.35 - minX) * s,
      PAD + (maxY - positions[i * 3 + 1]!) * s,
    ];
    return manifest.files.map((file, i) => ({ file, xy: point(i) }));
  }, [manifest, positions]);

  if (!manifest || !index || !projected) return null;
  const focus = selected ? index.files.get(selected) : undefined;
  const lit = focus ? new Set([focus.path, ...focus.imports, ...focus.dependents]) : null;
  const xyOf = new Map(projected.map((p) => [p.file.path, p.xy]));

  return (
    <div className={styles.fallback}>
      <p className={styles.fallbackNote}>
        WebGL is unavailable, so Atlas is showing a flat map. Everything else works.
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.fallbackSvg}
        role="img"
        aria-label={`Flat dependency map of ${manifest.totalFiles} files. Use the file tree to navigate with a keyboard.`}
      >
        <g className={styles.fallbackEdges}>
          {manifest.edges.map((edge) => {
            const a = xyOf.get(edge.from);
            const b = xyOf.get(edge.to);
            if (!a || !b) return null;
            const on = lit
              ? lit.has(edge.from) &&
                lit.has(edge.to) &&
                (edge.from === selected || edge.to === selected)
              : false;
            return (
              <line
                key={`${edge.from}>${edge.to}`}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                data-on={on ? 'true' : 'false'}
              />
            );
          })}
        </g>
        {projected.map(({ file, xy }) => {
          const radius = fileOrbScale(file.lines, file.dependents.length) * 6.4;
          return (
            <g
              key={file.path}
              data-graph-node={file.path}
              onClick={() => select(file.path)}
              onMouseEnter={() => setHovered(file.path)}
              onMouseLeave={() => setHovered(null)}
            >
              <circle cx={xy[0]} cy={xy[1]} r={radius * 1.8} fill="transparent" />
              <FlatOrb
                x={xy[0]}
                y={xy[1]}
                radius={file.path === selected ? radius * 1.15 : radius}
                color={roleColor(file.role)}
                dimmed={Boolean(lit && !lit.has(file.path))}
                selected={file.path === selected}
              />
              <title>{file.path}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
