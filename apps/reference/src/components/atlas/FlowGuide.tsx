import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { filePurpose } from '@agency/atlas';
import ProjectTour, { inspectFile } from './ProjectTour';
import { flowStagesFor, LANE_COLORS } from './scene/layouts';
import { useReducedMotion } from './scene/capabilities';
import { useAtlas } from './store';
import { useMobileAtlas } from './useMobileAtlas';
import { describeView } from './viewModes';
import styles from './Atlas.module.css';

const SAMPLE_FILES = 4;
const FLOW_ANIM_MS = 340;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Step-through guide for the Flow view: a layer rail, a plain-language explanation of the
 * layer in focus, and the real import counts that connect it to its neighbours.
 */
export default function FlowGuide() {
  const manifest = useAtlas((s) => s.manifest);
  const step = useAtlas((s) => s.flowStep);
  const setFlowStep = useAtlas((s) => s.setFlowStep);
  const activeRuntimeFlowId = useAtlas((s) => s.activeRuntimeFlowId);
  const setActiveRuntimeFlowId = useAtlas((s) => s.setActiveRuntimeFlowId);
  const index = useAtlas((s) => s.index);
  const mobilePane = useAtlas((s) => s.mobilePane);
  const mobile = useMobileAtlas();
  const onMapPane = !mobile || mobilePane === 'map';
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const expanded = mobile && step !== null;
  const [portaled, setPortaled] = useState(false);
  const [closing, setClosing] = useState(false);
  const [paneExiting, setPaneExiting] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const showOnMap = onMapPane || paneExiting;
  const animMs = reducedMotion ? 0 : FLOW_ANIM_MS;

  useEffect(() => setPortaled(true), []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeDetail = useCallback(() => {
    if (step === null) return;
    clearCloseTimer();
    if (!mobile || animMs === 0) {
      setFlowStep(null);
      setClosing(false);
      return;
    }
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setFlowStep(null);
      setClosing(false);
      closeTimerRef.current = null;
    }, animMs);
  }, [step, mobile, animMs, setFlowStep, clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!mobile || mobilePane === 'map') {
      setPaneExiting(false);
      return;
    }
    setPaneExiting(true);
    closeDetail();
    const id = window.setTimeout(() => setPaneExiting(false), animMs || 1);
    return () => window.clearTimeout(id);
  }, [mobile, mobilePane, closeDetail, animMs]);

  const runtimeFlows = manifest?.insights?.runtimeFlows ?? [];
  const activeRuntimeFlow = activeRuntimeFlowId
    ? (runtimeFlows.find((f) => f.id === activeRuntimeFlowId) ?? null)
    : null;

  const stages = useMemo(
    () => (manifest ? flowStagesFor(manifest, activeRuntimeFlowId) : []),
    [activeRuntimeFlowId, manifest],
  );
  const unit = activeRuntimeFlow ? 'Step' : 'Layer';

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

  useEffect(() => {
    if (!expanded) return;
    const close = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-flow-guide-root], dialog')) return;
      closeDetail();
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  }, [expanded, closing, closeDetail]);

  if (!manifest || stages.length === 0 || (mobile && !showOnMap)) return null;
  const reading = describeView('flow', manifest);

  const between = (a: number, b: number) => pairCounts.get(a < b ? `${a}-${b}` : `${b}-${a}`) ?? 0;
  const current = step !== null ? stages[step] : undefined;
  const example = current?.files[0] ? index?.files.get(current.files[0]) : undefined;
  const prev = step !== null && step > 0 ? stages[step - 1] : undefined;
  const next = step !== null && step < stages.length - 1 ? stages[step + 1] : undefined;
  const sourceNote = activeRuntimeFlow
    ? activeRuntimeFlow.description
    : manifest.flow.source === 'docs'
      ? `Flow from ${manifest.flow.sourcePath ?? 'your architecture doc'}`
      : 'Grouped by what each file does.';

  const detail =
    current && step !== null ? (
      <div className={styles.flowDetail} aria-live="polite">
        <div className={styles.flowDetailHead}>
          <p className={styles.flowKicker}>
            {unit} {step + 1} of {stages.length}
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
              onClick={() => (mobile ? closeDetail() : setFlowStep(null))}
            >
              Close
            </button>
          </div>
        </div>
        <h3 className={styles.flowTitle}>{current.label}</h3>
        <p className={styles.flowText}>{current.description}</p>
        {example && !activeRuntimeFlow && (
          <p className={styles.flowText}>
            <strong>{example.name}</strong> · {filePurpose(example)}
          </p>
        )}
        <ul className={styles.flowLinks}>
          <li>
            <strong>{current.files.length}</strong> files in this {unit.toLowerCase()}
          </li>
          {prev && between(step, step - 1) > 0 && (
            <li>
              <strong>{between(step, step - 1)}</strong> connections with{' '}
              <button type="button" onClick={() => setFlowStep(step - 1)}>
                {prev.label}
              </button>
            </li>
          )}
          {next && between(step, step + 1) > 0 && (
            <li>
              <strong>{between(step, step + 1)}</strong> connections with{' '}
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
                  <button type="button" title={path} onClick={() => inspectFile(path)}>
                    {path.split('/').pop()}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {mobile && <p className={styles.flowSourceMobile}>{sourceNote}</p>}
      </div>
    ) : null;

  const rail = (
    <ol className={styles.flowRail} aria-label="Layers, left to right">
      {stages.map((stage, i) => (
        <li key={stage.id}>
          <button
            type="button"
            className={styles.flowChip}
            aria-pressed={step === i}
            style={{ '--chip': LANE_COLORS[i % LANE_COLORS.length] } as CSSProperties}
            onClick={() => {
              if (mobile) {
                if (step !== i) {
                  clearCloseTimer();
                  setClosing(false);
                  setFlowStep(i);
                }
                return;
              }
              setFlowStep(step === i ? null : i);
            }}
          >
            <em>{pad(i + 1)}</em>
            {stage.label}
            <small>{stage.files.length}</small>
          </button>
        </li>
      ))}
    </ol>
  );

  const modes = (
    <div className={styles.flowStepButtons} role="group" aria-label="Flow mode">
      <ProjectTour />
      {runtimeFlows.length > 0 && (
        <button
          type="button"
          className={styles.ghostButtonSm}
          aria-pressed={!activeRuntimeFlow}
          onClick={() => setActiveRuntimeFlowId(null)}
        >
          Layers
        </button>
      )}
      {runtimeFlows.map((rf) => (
        <button
          key={rf.id}
          type="button"
          className={styles.ghostButtonSm}
          aria-pressed={activeRuntimeFlow?.id === rf.id}
          onClick={() => setActiveRuntimeFlowId(rf.id)}
        >
          {rf.label}
        </button>
      ))}
    </div>
  );

  const panel = (
    <aside
      ref={rootRef}
      className={styles.flowGuide}
      aria-label="Flow guide"
      data-flow-guide-root=""
      data-mobile-flow={mobile || undefined}
      data-flow-expanded={mobile ? expanded || undefined : step !== null || undefined}
      data-flow-closing={closing || undefined}
      data-flow-pane-exit={paneExiting || undefined}
      data-flow-motion={reducedMotion ? 'reduce' : undefined}
    >
      {!mobile && (
        <div className={styles.flowHeader}>
          <div>
            <p className={styles.flowKicker}>Maps</p>
            <h2 className={styles.mapGuideTitle}>Flow</h2>
          </div>
          <p className={styles.flowSource}>{sourceNote}</p>
          {modes}
        </div>
      )}

      {mobile ? (
        <>
          {modes}
          <p className={styles.flowLayersLabel}>{unit}s · swipe</p>
          <div className={styles.flowMobileShell}>
            <div className={styles.flowMobileRailSlot}>{rail}</div>
            {step !== null && detail && (
              <div className={styles.flowDetailMobile} key={step}>
                {detail}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className={styles.flowGuideScroll}>
          {rail}
          {detail ? (
            <div className={styles.flowDetailDesktop} key={step}>
              {detail}
            </div>
          ) : (
            <>
              <p className={styles.mapGuideWhat}>{reading.what}</p>
              <p className={styles.mapGuideLook}>{reading.look}</p>
            </>
          )}
        </div>
      )}
    </aside>
  );

  if (mobile) {
    if (!portaled) return null;
    return (
      <>
        {(expanded || closing) &&
          createPortal(
            <div
              className={styles.flowGuideScrim}
              aria-hidden="true"
              data-phase={closing ? 'out' : 'in'}
            />,
            document.body,
          )}
        {createPortal(panel, document.body)}
      </>
    );
  }

  return panel;
}
