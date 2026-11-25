import { useEffect, useRef } from 'react';
import type { EditorView } from '@codemirror/view';

interface CodePreviewProps {
  path: string;
  code: string;
}

async function languageFor(path: string) {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  if (['ts', 'tsx', 'mts', 'cts'].includes(ext)) {
    const { javascript } = await import('@codemirror/lang-javascript');
    return javascript({ typescript: true, jsx: ext === 'tsx' });
  }
  if (['js', 'jsx', 'mjs', 'cjs', 'json'].includes(ext)) {
    const { javascript } = await import('@codemirror/lang-javascript');
    return javascript({ jsx: ext === 'jsx' });
  }
  if (['css', 'scss', 'pcss'].includes(ext)) {
    const { css } = await import('@codemirror/lang-css');
    return css();
  }
  if (['html', 'astro', 'svelte', 'vue', 'svg', 'xml'].includes(ext)) {
    const { html } = await import('@codemirror/lang-html');
    return html();
  }
  return [];
}

/** Read-only, keyboard-scrollable source viewer for the Atlas inspector. */
export default function CodePreview({ path, code }: CodePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function mount() {
      const [{ EditorState }, view, language, highlight, { tags }] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        languageFor(path),
        import('@codemirror/language'),
        import('@lezer/highlight'),
      ]);
      if (cancelled || !containerRef.current) return;

      const style = highlight.HighlightStyle.define([
        { tag: [tags.keyword, tags.operatorKeyword, tags.tagName], color: 'var(--ref-accent-2)' },
        { tag: [tags.string, tags.attributeValue], color: 'var(--ref-accent)' },
        {
          tag: [tags.attributeName, tags.propertyName, tags.typeName],
          color: 'var(--ref-accent-3)',
        },
        { tag: [tags.number, tags.bool, tags.atom], color: 'var(--ref-warn)' },
        { tag: [tags.comment, tags.meta], color: 'var(--ref-text-dim)', fontStyle: 'italic' },
      ]);

      viewRef.current = new view.EditorView({
        state: EditorState.create({
          doc: code,
          extensions: [
            view.lineNumbers(),
            view.highlightActiveLine(),
            highlight.syntaxHighlighting(style),
            language,
            EditorState.readOnly.of(true),
            view.EditorView.contentAttributes.of({
              'aria-label': `Source of ${path}`,
              'aria-readonly': 'true',
            }),
            view.EditorView.theme({
              '&': {
                maxHeight: '420px',
                backgroundColor: 'var(--ref-bg-raised)',
                color: 'var(--ref-text)',
                fontSize: '0.78rem',
              },
              '.cm-scroller': { fontFamily: 'var(--ref-font-mono)', overflow: 'auto' },
              '.cm-gutters': {
                backgroundColor: 'var(--ref-bg)',
                color: 'var(--ref-text-dim)',
                borderRight: '1px solid var(--ref-line)',
              },
              '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--ref-panel-hover)' },
              '&.cm-focused': { outline: '2px solid var(--ref-accent)' },
            }),
          ],
        }),
        parent: containerRef.current,
      });
    }

    void mount();
    return () => {
      cancelled = true;
      viewRef.current?.destroy();
      viewRef.current = null;
    };
  }, [path, code]);

  return <div ref={containerRef} data-code-preview={path} data-lenis-prevent />;
}
