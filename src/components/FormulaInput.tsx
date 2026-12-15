import { useMemo, useState } from 'react';
import katex from 'katex';

interface Props {
  initialValue: string;
  onInsert: (latex: string, display: boolean) => void;
  onCancel: () => void;
}

export default function FormulaInput({ initialValue, onInsert, onCancel }: Props) {
  const [latex, setLatex] = useState(initialValue);
  const [display, setDisplay] = useState(false);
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

  function insert() {
    if (preview.html) onInsert(source, displayMode);
  }

  return <section className="formula-input" role="group" aria-label="수식 입력" onKeyDown={event => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); onCancel(); }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); insert(); }
  }}>
    <label className="field-label">LaTeX 수식
      <textarea autoFocus value={latex} rows={2} spellCheck={false} dir="ltr" placeholder={'\\frac{a}{b}'}
        onChange={event => setLatex(event.target.value)}/>
    </label>
    <label className="edge-option"><input type="checkbox" checked={display} onChange={event => setDisplay(event.target.checked)}/>별도 줄에 표시</label>
    {preview.html && <div className="formula-preview" aria-label="KaTeX 수식 미리보기" dangerouslySetInnerHTML={{ __html: preview.html }}/>}
    {preview.error && <p className="editor-error" role="alert">{preview.error}</p>}
    <div className="formula-actions">
      <button type="button" className="text-button" onClick={onCancel}>취소</button>
      <button type="button" className="primary-button" disabled={!preview.html} onClick={insert}>수식 삽입</button>
    </div>
  </section>;
}
