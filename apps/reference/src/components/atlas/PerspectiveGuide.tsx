import { useEffect, useState } from 'react';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { useAtlas } from './store';
import { useMobileAtlas } from './useMobileAtlas';
import { describeView } from './viewModes';
import ProjectTour from './ProjectTour';
import styles from './Atlas.module.css';

export default function PerspectiveGuide({ perspectiveId }: { perspectiveId: AtlasPerspectiveId }) {
  const manifest = useAtlas((s) => s.manifest);
  const select = useAtlas((s) => s.select);
  const focusGroup = useAtlas((s) => s.focusGroup);
  const setFocusGroup = useAtlas((s) => s.setFocusGroup);
  const mobile = useMobileAtlas();
  const [open, setOpen] = useState(true);
  const perspective = manifest?.insights?.perspectives?.find((item) => item.id === perspectiveId);
  const guide = describeView(perspectiveId, manifest);
  useEffect(() => {
    setFocusGroup(perspective?.nodes[0]?.id ?? null);
  }, [perspectiveId, perspective, setFocusGroup]);
  useEffect(() => {
    setOpen(!mobile);
  }, [mobile, perspectiveId]);
  if (!manifest) return null;
  const current =
    perspective?.nodes.find((node) => node.id === focusGroup) ?? perspective?.nodes[0] ?? null;

  return (
    <aside className={`${styles.flowGuide} ${styles.perspectiveGuide}`} aria-label={guide.label}>
      <div className={styles.flowHeader}>
        <div>
          <p className={styles.flowKicker}>{guide.familyLabel}</p>
          <h2 className={styles.mapGuideTitle}>{guide.label}</h2>
        </div>
        {perspectiveId === 'ship' && <ProjectTour deploymentOnly />}
        <button
          type="button"
          className={styles.ghostButtonSm}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Hide' : 'How to read this'}
        </button>
      </div>
      {open ? (
        <div className={styles.flowGuideScroll}>
          <p className={styles.mapGuideWhat}>{guide.what}</p>
          <p className={styles.mapGuideLook}>{guide.look}</p>
          <ol className={styles.mapGuideSteps}>
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {guide.summary && (
            <p className={styles.mapGuideFound}>
              <span>In this project</span>
              {guide.summary}
            </p>
          )}
        </div>
      ) : (
        <p className={styles.flowText}>{guide.what}</p>
      )}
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
                  setFocusGroup(node.id);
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
              {current.label}: {current.detail}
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
