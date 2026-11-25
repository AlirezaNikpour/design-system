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
        { tag: [tags.keyword, tags.operatorKeyword, tags.tagName], color: 'var(--ref-accent-2)' },
        { tag: [tags.string, tags.attributeValue], color: 'var(--ref-accent)' },
        {
          tag: [tags.attributeName, tags.propertyName, tags.variableName],
          color: 'var(--ref-accent-3)',
        },
        { tag: [tags.number, tags.bool, tags.atom], color: 'var(--ref-warn)' },
        { tag: [tags.comment, tags.meta], color: 'var(--ref-text-dim)', fontStyle: 'italic' },
        { tag: [tags.invalid], color: 'var(--ref-danger)' },
        {
          tag: [tags.punctuation, tags.bracket, tags.angleBracket],
          color: 'var(--ref-text)',
        },
      ]);

      const accessibleEditorTheme = CmView.theme({
        '&': {
          backgroundColor: 'var(--ref-bg-raised)',
          color: 'var(--ref-text)',
          fontFamily: 'var(--ref-font-mono)',
          fontSize: '0.8125rem',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--ref-bg)',
          color: 'var(--ref-text-dim)',
          borderRight: '1px solid var(--ref-line)',
        },
        '.cm-activeLine': {
          backgroundColor: 'var(--ref-panel-hover)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'var(--ref-panel-hover)',
          color: 'var(--ref-text)',
        },
        '.cm-cursor': {
          borderLeftColor: 'var(--ref-text)',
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
