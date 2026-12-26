import { useEffect, useState } from 'react';
import { ROLE_META } from '@agency/atlas';
import { roleColor } from '../../lib/role-colors';
import { useAtlas } from './store';
import { useMobileAtlas } from './useMobileAtlas';
import { describeView } from './viewModes';
import styles from './Atlas.module.css';

export default function MapGuide({ view }: { view: 'galaxy' | 'tree' }) {
  const manifest = useAtlas((s) => s.manifest);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const mobile = useMobileAtlas();
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setOpen(!mobile);
  }, [mobile, view]);
  if (!manifest) return null;
  const guide = describeView(view, manifest);

  return (
    <aside
      className={`${styles.flowGuide} ${styles.mapGuide}`}
      aria-label={`${guide.label} guide`}
      data-atlas-map-guide={view}
    >
      <div className={styles.flowHeader}>
        <div>
          <p className={styles.flowKicker}>{guide.familyLabel}</p>
          <h2 className={styles.mapGuideTitle}>{guide.label}</h2>
        </div>
        <div className={styles.flowStepButtons}>
          {selected && (
            <button type="button" className={styles.ghostButtonSm} onClick={() => select(null)}>
              Clear selection
            </button>
          )}
          <button
            type="button"
            className={styles.ghostButtonSm}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Hide' : 'How to read this'}
          </button>
        </div>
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
          {view === 'galaxy' && (
            <div>
              <p className={styles.flowKicker}>Color is the job a file does</p>
              <ul className={styles.mapGuideLegend} aria-label="Color legend">
                {manifest.roles.slice(0, 8).map((role) => (
                  <li key={role.role}>
                    <span
                      className={styles.dot}
                      style={{ backgroundColor: roleColor(role.role) }}
                      aria-hidden="true"
                    />
                    {ROLE_META[role.role].label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className={styles.flowText}>{guide.what}</p>
      )}
    </aside>
  );
}
