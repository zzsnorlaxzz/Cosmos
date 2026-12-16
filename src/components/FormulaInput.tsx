import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import katex from 'katex';

interface Props {
  initialValue: string;
  initialDisplay?: boolean;
  editing: boolean;
  onInsert: (latex: string, display: boolean) => void;
  onCancel: () => void;
}

export default function FormulaInput({ initialValue, initialDisplay = false, editing, onInsert, onCancel }: Props) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [latex, setLatex] = useState(initialValue);
  const [display, setDisplay] = useState(initialDisplay);
  const source = latex.trim();
  const displayMode = display || source.includes('\n');
  const preview = useMemo(() => {
    if (!source) return { html: '', error: '' };
    try {
      return { html: katex.renderToString(source, { displayMode, trust: false }), error: '' };
    } catch {
      return { html: '', error: '수식 문법을 확인하세요.' };
    }
  }, [source, displayMode]);

  useLayoutEffect(() => {
    const popup = dialog.current!;
    popup.showModal();
    field.current?.focus();
    return () => popup.close();
  }, []);

  function insert() {
    if (preview.html) onInsert(source, displayMode);
  }

  return <dialog ref={dialog} className="formula-input" aria-labelledby={title}
    onCancel={event => { event.preventDefault(); onCancel(); }}
    onKeyDown={event => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        insert();
      }
    }}>
    <div className="formula-header">
      <h2 id={title}>{editing ? '수식 수정' : '수식 입력'}</h2>
      <button type="button" className="icon-button" aria-label="수식 창 닫기" onClick={onCancel}><X size={18}/></button>
    </div>
    <div className="formula-body">
      <div className="formula-source">
        <label className="field-label">LaTeX 수식
          <textarea ref={field} value={latex} spellCheck={false} dir="ltr" placeholder={'\\frac{a}{b}'}
            onChange={event => setLatex(event.target.value)}/>
        </label>
        <label className="edge-option"><input type="checkbox" checked={display} onChange={event => setDisplay(event.target.checked)}/>별도 줄에 표시</label>
      </div>
      <section className="formula-result" aria-label="KaTeX 수식 미리보기">
        <h3>수식 모양</h3>
        {preview.html && <div className="formula-preview" dangerouslySetInnerHTML={{ __html: preview.html }}/>}
        {preview.error && <p className="editor-error" role="alert">{preview.error}</p>}
      </section>
    </div>
    <div className="formula-actions">
      <button type="button" className="text-button" onClick={onCancel}>취소</button>
      <button type="button" className="primary-button" disabled={!preview.html} onClick={insert}>{editing ? '수식 적용' : '수식 삽입'}</button>
    </div>
  </dialog>;
}
