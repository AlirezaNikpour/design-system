import { useMemo, useState } from 'react';
import type { AtlasSystemKind, AtlasSystemMap } from '@agency/atlas';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

const MAX_SYSTEMS = 12;
const PER_ROW = 3;
const WIDTH = 330;
const BOX_W = 98;
const BOX_H = 38;
const ROW_GAP = 34;

/** Rows top to bottom: what people touch first, then what it relies on. */
const KIND_ROWS: Array<{ kind: AtlasSystemKind; color: string }> = [
  { kind: 'ui', color: '#5ee0ff' },
  { kind: 'api', color: '#7cf7d4' },
  { kind: 'security', color: '#ff8fa3' },
  { kind: 'service', color: '#a597ff' },
  { kind: 'ai', color: '#f5a6ff' },
  { kind: 'tooling', color: '#ffd479' },
  { kind: 'data', color: '#8fb8ff' },
  { kind: 'infra', color: '#ffb27a' },
  { kind: 'other', color: '#9aa7b8' },
];

const shorten = (text: string) => (text.length > 14 ? `${text.slice(0, 13)}…` : text);

/** The project's subsystems as boxes, joined by the imports and HTTP calls between them. */
export default function SystemMap({ systems }: { systems: AtlasSystemMap }) {
  const select = useAtlas((s) => s.select);
  const [activeId, setActiveId] = useState<string | null>(null);

  const layout = useMemo(() => {
    const shown = systems.nodes.slice(0, MAX_SYSTEMS);
    const boxes = new Map<string, { x: number; y: number; color: string }>();
    let y = 4;
    for (const { kind, color } of KIND_ROWS) {
      const group = shown.filter((node) => node.kind === kind);
      for (let start = 0; start < group.length; start += PER_ROW) {
        const row = group.slice(start, start + PER_ROW);
        const slot = WIDTH / row.length;
        row.forEach((node, i) => boxes.set(node.id, { x: slot * (i + 0.5), y, color }));
        y += BOX_H + ROW_GAP;
      }
    }
    return { shown, boxes, height: y - ROW_GAP + 4 };
  }, [systems]);

  const active = layout.shown.find((node) => node.id === activeId) ?? layout.shown[0];
  if (!active) return null;
  const labelOf = (id: string) => systems.nodes.find((node) => node.id === id)?.label ?? id;
  const links = (ids: Array<{ id: string; count: number; http: boolean }>) =>
    ids.map((l) => `${labelOf(l.id)} (${l.count}${l.http ? ' HTTP' : ''})`).join(', ');
  const uses = systems.edges
    .filter((e) => e.from === active.id)
    .map((e) => ({ id: e.to, count: e.count, http: e.kind === 'http' }));
  const usedBy = systems.edges
    .filter((e) => e.to === active.id)
    .map((e) => ({ id: e.from, count: e.count, http: e.kind === 'http' }));
  const openPath = active.entryPoints[0] ?? active.files[0];

  return (
    <div className={styles.systemMap}>
      <div className={styles.systemCanvas} style={{ aspectRatio: `${WIDTH} / ${layout.height}` }}>
        <svg viewBox={`0 0 ${WIDTH} ${layout.height}`} aria-hidden="true">
          {systems.edges.map((edge) => {
            const from = layout.boxes.get(edge.from);
            const to = layout.boxes.get(edge.to);
            if (!from || !to) return null;
            const y1 = from.y + BOX_H / 2;
            const y2 = to.y + BOX_H / 2;
            const bend = from.y === to.y ? BOX_H : 0;
            const midY = (y1 + y2) / 2 + bend;
            const on = edge.from === active.id || edge.to === active.id;
            return (
              <path
                key={`${edge.from}-${edge.to}-${edge.kind}`}
                d={`M${from.x},${y1} C${from.x},${midY} ${to.x},${midY} ${to.x},${y2}`}
                fill="none"
                stroke={on ? from.color : 'currentColor'}
                strokeOpacity={on ? 0.9 : 0.16}
                strokeWidth={Math.min(1 + Math.log2(edge.count), 5)}
                strokeDasharray={edge.kind === 'http' ? '4 4' : undefined}
              />
            );
          })}
        </svg>
        {layout.shown.map((node) => {
          const box = layout.boxes.get(node.id);
          if (!box) return null;
          return (
            <button
              key={node.id}
              type="button"
              className={styles.systemNode}
              aria-pressed={node.id === active.id}
              title={node.id}
              style={{
                left: `${((box.x - BOX_W / 2) / WIDTH) * 100}%`,
                top: `${(box.y / layout.height) * 100}%`,
                width: `${(BOX_W / WIDTH) * 100}%`,
                height: `${(BOX_H / layout.height) * 100}%`,
                borderColor: box.color,
              }}
              onClick={() => setActiveId(node.id)}
            >
              {shorten(node.label.replace(/^(UI|Backend): /, ''))}
              <small>{node.files.length} files</small>
            </button>
          );
        })}
      </div>
      <div className={styles.deployCard} aria-live="polite">
        <span className={styles.deployKind}>{active.kind}</span>
        <span className={styles.flowLabel}>{active.label}</span>
        <span className={styles.muted}>
          {active.files.length} file{active.files.length === 1 ? '' : 's'} ·{' '}
          {active.totalLines.toLocaleString()} lines
        </span>
        <span className={styles.muted}>Uses: {uses.length ? links(uses) : 'no other system'}</span>
        <span className={styles.muted}>
          Used by: {usedBy.length ? links(usedBy) : 'no other system'}
        </span>
        {openPath && (
          <button type="button" className={styles.pathButton} onClick={() => select(openPath)}>
            <span className={styles.pathText}>{openPath}</span>
          </button>
        )}
      </div>
      {systems.nodes.length > MAX_SYSTEMS && (
        <p className={styles.muted}>
          Showing the {MAX_SYSTEMS} largest of {systems.nodes.length} systems.
        </p>
      )}
    </div>
  );
}
