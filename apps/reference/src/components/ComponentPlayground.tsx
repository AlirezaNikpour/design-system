import { useEffect, useMemo, useState } from 'react';
import { PRIMITIVES_CSS, SEMANTIC_CSS, THEME_CSS_BY_ID, type ThemeId } from '@agency/tokens';
import type {
  StoryControl,
  StoryVariant,
} from '../../../../packages/components/src/story-types.js';
import CodeMirrorPanel, { type CodePanelLanguage } from './CodeMirrorPanel';
import styles from './ComponentPlayground.module.css';

interface ComponentPlaygroundProps {
  componentName: string;
  controls: readonly StoryControl[];
  variants: readonly StoryVariant[];
  variantsHtml: Record<string, string>;
  defaultProps: Record<string, unknown>;
  defaultSlotHtml?: string;
  initialPlaygroundHtml: string;
  initialPlaygroundCss: string;
  previewHostId: string;
  previewFrameId: string;
}

const VIEWPORTS = [
  { id: '390', label: '390px', width: '390px' },
  { id: '768', label: '768px', width: '768px' },
  { id: '1440', label: '1440px', width: '1440px' },
] as const;

const THEME_OPTIONS: ReadonlyArray<{ id: ThemeId; label: string }> = [
  { id: 'default', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'client-x', label: 'Client X' },
  { id: 'client-y', label: 'Client Y' },
];

const DEFAULT_JS_COMMENT = `// Optional sandboxed JavaScript (runs inside <iframe sandbox="allow-scripts">)\n`;

function scoreVariantMatch(
  variant: StoryVariant,
  activeProps: Record<string, unknown>,
  controls: readonly StoryControl[],
): number {
  let score = 0;
  for (const control of controls) {
    if (control.name === 'slotHtml') continue;
    const expected = activeProps[control.name];
    const actual = variant.props[control.name];
    if (expected === actual) {
      score += 2;
    } else if (actual === undefined && expected === false) {
      score += 1;
    }
  }
  return score;
}

export default function ComponentPlayground({
  componentName,
  controls,
  variants,
  variantsHtml,
  defaultProps,
  defaultSlotHtml = '',
  initialPlaygroundHtml,
  initialPlaygroundCss,
  previewHostId,
  previewFrameId,
}: ComponentPlaygroundProps) {
  const [viewport, setViewport] = useState<(typeof VIEWPORTS)[number]['width']>('1440px');
  const [theme, setTheme] = useState<ThemeId>('default');
  const [activeVariantId, setActiveVariantId] = useState<string>(variants[0]?.id ?? 'default');
  const [controlValues, setControlValues] = useState<Record<string, unknown>>({
    ...defaultProps,
    ...(defaultSlotHtml ? { slotHtml: defaultSlotHtml } : {}),
  });

  const [activeTab, setActiveTab] = useState<CodePanelLanguage>('html');
  const [htmlCode, setHtmlCode] = useState(initialPlaygroundHtml);
  const [cssCode, setCssCode] = useState(initialPlaygroundCss);
  const [jsCode, setJsCode] = useState(DEFAULT_JS_COMMENT);
  const [debouncedDoc, setDebouncedDoc] = useState({
    html: initialPlaygroundHtml,
    css: initialPlaygroundCss,
    js: DEFAULT_JS_COMMENT,
  });
  const [copyFeedback, setCopyFeedback] = useState<string>('');
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const initialTheme = document.documentElement.getAttribute('data-theme') as ThemeId | null;
    if (initialTheme && THEME_OPTIONS.some((t) => t.id === initialTheme)) {
      setTheme(initialTheme);
    }

    const onThemeChange = (event: Event) => {
      const next = (event as CustomEvent<ThemeId>).detail;
      if (next && THEME_OPTIONS.some((t) => t.id === next)) {
        setTheme(next);
      }
    };
    window.addEventListener('agency:themechange', onThemeChange);
    return () => window.removeEventListener('agency:themechange', onThemeChange);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRuntimeError(null);
      setDebouncedDoc({ html: htmlCode, css: cssCode, js: jsCode });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [htmlCode, cssCode, jsCode]);

  useEffect(() => {
    function handleSandboxMessage(event: MessageEvent) {
      if (
        event.origin === 'null' &&
        event.data &&
        typeof event.data === 'object' &&
        (event.data as { source?: string }).source === 'agency-playground-sandbox'
      ) {
        const message = (event.data as { error?: string }).error;
        if (typeof message === 'string') {
          setRuntimeError(message);
        }
      }
    }
    window.addEventListener('message', handleSandboxMessage);
    return () => window.removeEventListener('message', handleSandboxMessage);
  }, []);

  // Update the static build-rendered preview frame width and variant fixture HTML cleanly
  useEffect(() => {
    const frame = document.getElementById(previewFrameId);
    if (frame) {
      frame.style.width = '100%';
      frame.style.maxWidth = viewport;
      frame.setAttribute('data-theme', theme);
    }
  }, [viewport, theme, previewFrameId]);

  useEffect(() => {
    const host = document.getElementById(previewHostId);
    const fixtureHtml = variantsHtml[activeVariantId];
    if (host && fixtureHtml) {
      host.innerHTML = fixtureHtml;
      if (typeof controlValues.slotHtml === 'string' && controlValues.slotHtml.trim().length > 0) {
        const btnOrAnchor = host.querySelector('button, a');
        if (btnOrAnchor && componentName === 'Button') {
          btnOrAnchor.textContent = controlValues.slotHtml;
        }
      }
    }
  }, [activeVariantId, variantsHtml, previewHostId, controlValues.slotHtml, componentName]);

  const matchedVariant = useMemo(() => {
    return variants.find((v) => v.id === activeVariantId) ?? variants[0];
  }, [variants, activeVariantId]);

  function handleSelectVariant(variant: StoryVariant) {
    setActiveVariantId(variant.id);
    setControlValues({
      ...variant.props,
      ...(variant.slotHtml ? { slotHtml: variant.slotHtml } : {}),
    });
  }

  function handleControlChange(name: string, nextValue: unknown) {
    const updated = { ...controlValues, [name]: nextValue };
    setControlValues(updated);

    if (variants.length > 0 && name !== 'slotHtml') {
      let best = variants[0]!;
      let bestScore = -1;
      for (const variant of variants) {
        const score = scoreVariantMatch(variant, updated, controls);
        if (score > bestScore) {
          best = variant;
          bestScore = score;
        }
      }
      setActiveVariantId(best.id);
    }
  }

  function handleSwitchTheme(nextTheme: ThemeId) {
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    try {
      window.localStorage.setItem('agency-ds-theme', nextTheme);
    } catch {
      // Ignore storage failures
    }
    window.dispatchEvent(new CustomEvent<ThemeId>('agency:themechange', { detail: nextTheme }));
  }

  async function handleCopy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(`Copied ${label}`);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    } catch {
      setCopyFeedback('Clipboard unavailable');
    }
  }

  const sandboxSrcDoc = useMemo(() => {
    const themeCss = THEME_CSS_BY_ID[theme] ?? THEME_CSS_BY_ID.default;
    const escapedJs = debouncedDoc.js.replace(/<\/script>/gi, '<\\/script>');
    return `<!doctype html>
<html lang="en" data-theme="${theme}">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />
    <style>
      ${PRIMITIVES_CSS}
      ${SEMANTIC_CSS}
      ${themeCss}
      body {
        margin: 0;
        padding: var(--space-4);
        background-color: var(--color-surface);
        color: var(--color-text);
        font-family: var(--font-body);
      }
      ${debouncedDoc.css}
    </style>
  </head>
  <body>
    <div id="sandbox-root">${debouncedDoc.html}</div>
    <script>
      window.addEventListener('error', function (err) {
        window.parent.postMessage({ source: 'agency-playground-sandbox', error: err.message }, '*');
      });
      try {
        ${escapedJs}
      } catch (err) {
        window.parent.postMessage({ source: 'agency-playground-sandbox', error: err && err.message ? err.message : String(err) }, '*');
      }
    </script>
  </body>
</html>`;
  }, [theme, debouncedDoc]);

  const activeEditorValue =
    activeTab === 'html' ? htmlCode : activeTab === 'css' ? cssCode : jsCode;

  return (
    <div className={styles.section} data-playground-ready={hydrated ? 'true' : 'false'}>
      {/* Viewport, Theme & Variant Controls Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.group} role="group" aria-label="Preview viewport width">
          <span className={styles.groupLabel}>Viewport</span>
          {VIEWPORTS.map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => setViewport(vp.width)}
              aria-pressed={viewport === vp.width}
              className={`${styles.pillButton} ${viewport === vp.width ? styles.pillButtonActive : ''}`}
            >
              {vp.label}
            </button>
          ))}
        </div>

        <div className={styles.group} role="group" aria-label="Preview theme">
          <span className={styles.groupLabel}>Theme</span>
          {THEME_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSwitchTheme(t.id)}
              aria-pressed={theme === t.id}
              className={`${styles.pillButton} ${theme === t.id ? styles.pillButtonActive : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {variants.length > 0 && (
          <div className={styles.group} role="group" aria-label="Pre-rendered story variants">
            <span className={styles.groupLabel}>Variant</span>
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => handleSelectVariant(variant)}
                aria-pressed={activeVariantId === variant.id}
                className={`${styles.pillButton} ${activeVariantId === variant.id ? styles.pillButtonActive : ''}`}
              >
                {variant.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Props Controls mapped to build-generated story fixtures */}
      {controls.length > 0 && (
        <div className={styles.controlsCard}>
          <div className={styles.controlsHeader}>
            <h3 className={styles.subHeading}>Props Controls</h3>
            <p className={styles.fixtureNote}>
              Matching build-rendered fixture:{' '}
              <strong>{matchedVariant?.label ?? activeVariantId}</strong>
            </p>
          </div>

          <div className={styles.controlsGrid}>
            {controls.map((control) => {
              const current = controlValues[control.name];
              const fieldId = `ctrl-${componentName}-${control.name}`;

              if (control.type === 'boolean') {
                return (
                  <div key={control.name} className={styles.controlField}>
                    <label className={styles.checkboxRow} htmlFor={fieldId}>
                      <input
                        id={fieldId}
                        type="checkbox"
                        checked={Boolean(current)}
                        onChange={(e) => handleControlChange(control.name, e.target.checked)}
                      />
                      <span>{control.label}</span>
                    </label>
                    <span className={styles.fixtureNote}>{control.description}</span>
                  </div>
                );
              }

              if (control.type === 'select' && control.options) {
                return (
                  <div key={control.name} className={styles.controlField}>
                    <label htmlFor={fieldId} className={styles.controlLabel}>
                      {control.label}
                    </label>
                    <select
                      id={fieldId}
                      value={String(current ?? control.options[0] ?? '')}
                      onChange={(e) => handleControlChange(control.name, e.target.value)}
                      className={styles.controlSelect}
                    >
                      {control.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }

              if (control.type === 'number') {
                return (
                  <div key={control.name} className={styles.controlField}>
                    <label htmlFor={fieldId} className={styles.controlLabel}>
                      {control.label}
                    </label>
                    <input
                      id={fieldId}
                      type="number"
                      min={control.min}
                      max={control.max}
                      value={Number(current ?? 0)}
                      onChange={(e) => handleControlChange(control.name, Number(e.target.value))}
                      className={styles.controlInput}
                    />
                  </div>
                );
              }

              return (
                <div key={control.name} className={styles.controlField}>
                  <label htmlFor={fieldId} className={styles.controlLabel}>
                    {control.label}
                  </label>
                  <input
                    id={fieldId}
                    type={control.type === 'color' ? 'color' : 'text'}
                    value={String(current ?? '')}
                    onChange={(e) => handleControlChange(control.name, e.target.value)}
                    className={styles.controlInput}
                  />
                </div>
              );
            })}
          </div>

          <pre tabIndex={0} className={styles.propsReadout} aria-label="Current control props JSON">
            {JSON.stringify(controlValues, null, 2)}
          </pre>
        </div>
      )}

      {/* Isolated CodePen-style CodeMirror 6 + Sandboxed Iframe Playground */}
      <div className={styles.playgroundBox}>
        <div className={styles.limitationBanner}>
          Astro components are compiled at build time. This playground edits the rendered HTML, CSS,
          and JavaScript rather than recompiling <code>.astro</code> source inside the browser.
        </div>

        <div className={styles.editorHeader}>
          <div className={styles.tabGroup} role="tablist" aria-label="Playground code panels">
            {(['html', 'css', 'js'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`${styles.pillButton} ${activeTab === tab ? styles.pillButtonActive : ''}`}
              >
                {tab === 'html' ? 'HTML' : tab === 'css' ? 'CSS' : 'JavaScript'}
              </button>
            ))}
          </div>

          <div className={styles.group}>
            {copyFeedback && (
              <span className={styles.fixtureNote} role="status">
                {copyFeedback}
              </span>
            )}
            <button
              type="button"
              className={styles.pillButton}
              onClick={() => handleCopy(activeEditorValue, activeTab.toUpperCase())}
            >
              Copy {activeTab.toUpperCase()}
            </button>
            <button
              type="button"
              className={styles.pillButton}
              onClick={() => {
                setHtmlCode(initialPlaygroundHtml);
                setCssCode(initialPlaygroundCss);
                setJsCode(DEFAULT_JS_COMMENT);
                setRuntimeError(null);
              }}
            >
              Reset Playground
            </button>
          </div>
        </div>

        <div className={styles.editorGrid}>
          <div className={styles.editorPane}>
            <CodeMirrorPanel
              language={activeTab}
              value={activeEditorValue}
              label={`Editable ${activeTab.toUpperCase()} code for ${componentName}`}
              onChange={(next) => {
                if (activeTab === 'html') setHtmlCode(next);
                else if (activeTab === 'css') setCssCode(next);
                else setJsCode(next);
              }}
            />
          </div>

          <div className={styles.iframePane}>
            <span className={styles.fixtureNote}>
              Sandboxed preview (theme: <strong>{theme}</strong>, viewport:{' '}
              <strong>{viewport}</strong>)
            </span>
            {runtimeError && (
              <div role="alert" className={styles.errorBanner}>
                Sandbox script error: {runtimeError}
              </div>
            )}
            <iframe
              title={`${componentName} isolated sandbox preview`}
              sandbox="allow-scripts"
              srcDoc={sandboxSrcDoc}
              style={{ maxWidth: viewport }}
              className={styles.iframeFrame}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
