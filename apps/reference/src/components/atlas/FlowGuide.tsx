import { useMemo, type CSSProperties } from 'react';
import { LANE_COLORS } from './scene/layouts';
import { useAtlas } from './store';
import styles from './Atlas.module.css';

const SAMPLE_FILES = 4;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Step-through guide for the Flow view: a layer rail, a plain-language explanation of the
 * layer in focus, and the real import counts that connect it to its neighbours.
 */
export default function FlowGuide() {
  const manifest = useAtlas((s) => s.manifest);
  const step = useAtlas((s) => s.flowStep);
  const setFlowStep = useAtlas((s) => s.setFlowStep);
  const select = useAtlas((s) => s.select);

  const stages = manifest?.flow.stages ?? [];

  /** Import counts between each pair of layers, regardless of direction. */
  const pairCounts = useMemo(() => {
    const stageOf = new Map<string, number>();
    stages.forEach((stage, i) => stage.files.forEach((path) => stageOf.set(path, i)));
    const counts = new Map<string, number>();
    for (const edge of manifest?.edges ?? []) {
      const a = stageOf.get(edge.from);
      const b = stageOf.get(edge.to);
      if (a === undefined || b === undefined || a === b) continue;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [manifest, stages]);

  if (!manifest || stages.length === 0) return null;

  const between = (a: number, b: number) => pairCounts.get(a < b ? `${a}-${b}` : `${b}-${a}`) ?? 0;
  const current = step !== null ? stages[step] : undefined;
  const prev = step !== null && step > 0 ? stages[step - 1] : undefined;
  const next = step !== null && step < stages.length - 1 ? stages[step + 1] : undefined;
  const sourceNote =
    manifest.flow.source === 'docs'
      ? `Flow from ${manifest.flow.sourcePath ?? 'your architecture doc'}`
      : 'Inferred from file roles. Add an arrow chain (A → B → C) to an architecture doc to set your own flow.';

  return (
    <section className={styles.flowGuide} aria-label="Flow guide">
      <div className={styles.flowHeader}>
        <p className={styles.flowKicker}>How this project flows</p>
        <p className={styles.flowSource}>{sourceNote}</p>
      </div>

      <ol className={styles.flowRail} aria-label="Layers, left to right">
        {stages.map((stage, i) => (
          <li key={stage.id}>
            <button
              type="button"
              className={styles.flowChip}
              aria-pressed={step === i}
              style={{ '--chip': LANE_COLORS[i % LANE_COLORS.length] } as CSSProperties}
              onClick={() => setFlowStep(step === i ? null : i)}
            >
              <em>{pad(i + 1)}</em>
              {stage.label}
              <small>{stage.files.length}</small>
            </button>
          </li>
        ))}
      </ol>

      {current && step !== null ? (
        <div className={styles.flowDetail} aria-live="polite">
          <div className={styles.flowDetailHead}>
            <p className={styles.flowKicker}>
              Layer {step + 1} of {stages.length}
            </p>
            <div className={styles.flowStepButtons}>
              <button
                type="button"
                className={styles.ghostButtonSm}
                disabled={!prev}
                onClick={() => setFlowStep(step - 1)}
              >
                ← Back
              </button>
              <button
                type="button"
                className={styles.ghostButtonSm}
                disabled={!next}
                onClick={() => setFlowStep(step + 1)}
              >
                Next →
              </button>
              <button
                type="button"
                className={styles.ghostButtonSm}
                onClick={() => setFlowStep(null)}
              >
                Whole flow
              </button>
            </div>
          </div>
          <h3 className={styles.flowTitle}>{current.label}</h3>
          <p className={styles.flowText}>{current.description}</p>
          <ul className={styles.flowLinks}>
            <li>
              <strong>{current.files.length}</strong> files in this layer
            </li>
            {prev && (
              <li>
                <strong>{between(step, step - 1)}</strong> imports link it with{' '}
                <button type="button" onClick={() => setFlowStep(step - 1)}>
                  {prev.label}
                </button>
              </li>
            )}
            {next && (
              <li>
                <strong>{between(step, step + 1)}</strong> imports link it with{' '}
                <button type="button" onClick={() => setFlowStep(step + 1)}>
                  {next.label}
                </button>
              </li>
            )}
          </ul>
          {current.files.length > 0 && (
            <div className={styles.flowSamples}>
              <p className={styles.flowKicker}>Start with</p>
              <ul>
                {current.files.slice(0, SAMPLE_FILES).map((path) => (
                  <li key={path}>
                    <button type="button" title={path} onClick={() => select(path)}>
                      {path.split('/').pop()}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className={styles.flowText}>
          Read left to right. Each column is one layer of the project, and the lines between layers
          are real imports. Pick a layer to zoom in and see what it does and what it connects to.
        </p>
      )}
    </section>
  );
}
