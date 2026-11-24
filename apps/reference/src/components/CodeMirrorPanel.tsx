import { useEffect, useRef } from 'react';
import type { EditorView } from '@codemirror/view';

export type CodePanelLanguage = 'html' | 'css' | 'js';

interface CodeMirrorPanelProps {
  language: CodePanelLanguage;
  value: string;
  label: string;
  onChange: (nextValue: string) => void;
}

export default function CodeMirrorPanel({
  language,
  value,
  label,
  onChange,
}: CodeMirrorPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const initialValueRef = useRef(value);
  onChangeRef.current = onChange;
  initialValueRef.current = value;

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    let cancelled = false;

    async function mountEditor() {
      const [
        { EditorState },
        { EditorView: CmView },
        { HighlightStyle, syntaxHighlighting },
        { tags },
        { basicSetup },
        langMod,
      ] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('@codemirror/language'),
        import('@lezer/highlight'),
        import('codemirror'),
        language === 'html'
          ? import('@codemirror/lang-html').then((m) => m.html())
          : language === 'css'
            ? import('@codemirror/lang-css').then((m) => m.css())
            : import('@codemirror/lang-javascript').then((m) => m.javascript()),
      ]);

      if (cancelled || !containerRef.current) return;

      // Semantic-token-backed highlight style ensuring >= 4.5:1 WCAG AA contrast across all themes
      const accessibleHighlight = HighlightStyle.define([
        { tag: [tags.keyword, tags.operatorKeyword, tags.tagName], color: 'var(--color-primary)' },
        { tag: [tags.string, tags.attributeValue], color: 'var(--color-success)' },
        {
          tag: [tags.attributeName, tags.propertyName, tags.variableName],
          color: 'var(--color-info)',
        },
        { tag: [tags.number, tags.bool, tags.atom], color: 'var(--color-warning)' },
        { tag: [tags.comment, tags.meta], color: 'var(--color-text-muted)', fontStyle: 'italic' },
        { tag: [tags.invalid], color: 'var(--color-danger)' },
        {
          tag: [tags.punctuation, tags.bracket, tags.angleBracket],
          color: 'var(--color-text)',
        },
      ]);

      const accessibleEditorTheme = CmView.theme({
        '&': {
          backgroundColor: 'var(--color-surface)',
          color: 'var(--color-text)',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.8125rem',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--color-surface-sunken)',
          color: 'var(--color-text-muted)',
          borderRight: '1px solid var(--color-border)',
        },
        '.cm-activeLine': {
          backgroundColor: 'var(--color-surface-raised)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'var(--color-surface-raised)',
          color: 'var(--color-text)',
        },
        '.cm-cursor': {
          borderLeftColor: 'var(--color-text)',
        },
      });

      const view = new CmView({
        state: EditorState.create({
          doc: initialValueRef.current,
          extensions: [
            syntaxHighlighting(accessibleHighlight),
            accessibleEditorTheme,
            basicSetup,
            langMod,
            CmView.lineWrapping,
            CmView.contentAttributes.of({ 'aria-label': label }),
            CmView.updateListener.of((update) => {
              if (update.docChanged) {
                onChangeRef.current(update.state.doc.toString());
              }
            }),
          ],
        }),
        parent: containerRef.current,
      });

      viewRef.current = view;
    }

    void mountEditor();

    return () => {
      cancelled = true;
      viewRef.current?.destroy();
      viewRef.current = null;
    };
  }, [language, label]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={containerRef} data-cm-panel={language} />;
}
