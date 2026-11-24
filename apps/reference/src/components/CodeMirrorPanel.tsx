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
      const [{ EditorState }, { EditorView: CmView }, { basicSetup }, langMod] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('codemirror'),
        language === 'html'
          ? import('@codemirror/lang-html').then((m) => m.html())
          : language === 'css'
            ? import('@codemirror/lang-css').then((m) => m.css())
            : import('@codemirror/lang-javascript').then((m) => m.javascript()),
      ]);

      if (cancelled || !containerRef.current) return;

      const view = new CmView({
        state: EditorState.create({
          doc: initialValueRef.current,
          extensions: [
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
