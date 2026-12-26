import { useEffect, useState } from 'react';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

export default function PerspectiveGuide({ perspectiveId }: { perspectiveId: AtlasPerspectiveId }) {
  const manifest = useAtlas((s) => s.manifest);
  const select = useAtlas((s) => s.select);
  const perspective = manifest?.insights?.perspectives?.find((item) => item.id === perspectiveId);
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => setActive(null), [perspectiveId]);
  if (!manifest) return null;
  const current = perspective?.nodes.find((node) => node.id === active) ?? perspective?.nodes[0];

  return (
    <aside
      className={`${styles.flowGuide} ${styles.perspectiveGuide}`}
      aria-label={perspective?.label ?? 'Perspective'}
    >
      <div className={styles.flowHeader}>
        <p className={styles.flowKicker}>{perspective?.label ?? 'Perspective'}</p>
        <p className={styles.flowSource}>
          {perspective?.summary ?? 'Atlas has nothing to show in this view for this project.'}
        </p>
      </div>
      {perspective && perspective.nodes.length > 0 ? (
        <>
          <div className={styles.perspectiveChips} role="list">
            {perspective.nodes.slice(0, 14).map((node) => (
              <button
                key={node.id}
                type="button"
                role="listitem"
                className={styles.perspectiveChip}
                aria-pressed={current?.id === node.id}
                onClick={() => {
                  setActive(node.id);
                  if (node.files[0]) select(node.files[0]);
                }}
              >
                {node.label}
                <span className={styles.perspectiveChipCount}>{node.files.length}</span>
              </button>
            ))}
          </div>
          {current && (
            <p className={styles.perspectiveDetail}>
              {current.detail}
              {current.files[0] ? ` · ${current.files[0]}` : ''}
            </p>
          )}
        </>
      ) : (
        <p className={styles.flowText}>Nothing in this project matches this view yet.</p>
      )}
    </aside>
  );
}
