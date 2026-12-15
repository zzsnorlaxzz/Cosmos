import { useEffect, useMemo, useRef, useState } from 'react';
import { FilePenLine, Save, Sigma, X } from 'lucide-react';
import type { GraphNode } from '../types';

import { filenameFromTitle, readConceptMarkdown } from '../data/conceptMarkdown';
import FormulaInput from './FormulaInput';

interface Props {
  initialPath: string | null;
  initialMarkdown?: string;
  nodes: GraphNode[];
  onSave: (path: string | null, filename: string, markdown: string) => Promise<string>;
  onClose: () => void;
}

function wikiLink(from: string | null, to: GraphNode) {
  const source = from?.split('/').slice(0, -1) ?? [];
  const target = to.relativePath.split('/');
  while (source.length && source[0] === target[0]) {
    source.shift();
    target.shift();
  }
  const path = [...source.map(() => '..'), ...target].map(encodeURIComponent).join('/');
  const label = to.title.replace(/[\[\]|\r\n]/g, ' ').trim();
  return '[[' + path + (label ? '|' + label : '') + ']]';
}

export default function MarkdownEditor({ initialPath, initialMarkdown, nodes, onSave, onClose }: Props) {
  const [path, setPath] = useState(initialPath);
  const [markdown, setMarkdown] = useState(() => (initialMarkdown ?? '').replace(/\r\n?/g, '\n'));
  const [lastSaved, setLastSaved] = useState(markdown);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const [raw, setRaw] = useState(false);
  const [formula, setFormula] = useState<{ start: number; end: number; initialValue: string } | null>(null);
  const concept = useMemo(() => readConceptMarkdown(markdown, path), [markdown, path]);
  const showRaw = raw || !concept;
  const content = showRaw ? markdown : concept.body;
  const field = useRef<HTMLTextAreaElement>(null);
  const inFlight = useRef(false);
  const dirty = markdown !== lastSaved;
  const link = cursor === null ? null : content.slice(0, cursor).match(/\[\[([^\[\]|\r\n]*)$/);
  const query = link?.[1].trim().toLocaleLowerCase();
  const suggestions = query === undefined ? [] : nodes.filter(node =>
    node.id !== path && [node.title, node.relativePath, ...node.aliases].some(value => value.toLocaleLowerCase().includes(query)),
  ).slice(0, 6);

  useEffect(() => {
    if (!dirty && !saving) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, saving]);

  async function save() {
    if (inFlight.current || (path && markdown === lastSaved)) return;
    inFlight.current = true;
    setSaving(true);
    setError('');
    setMessage('');
    setCursor(null);
    try {
      const originalUsesCRLF = initialMarkdown?.includes('\r\n') && !initialMarkdown.replace(/\r\n/g, '').includes('\n');
      const filename = path ?? filenameFromTitle(concept?.title ?? '');
      if (!filename) throw new Error('파일 이름으로 사용할 개념 제목을 입력하세요.');
      const savedPath = await onSave(path, filename, originalUsesCRLF ? markdown.replace(/\n/g, '\r\n') : markdown);
      setPath(savedPath);
      setLastSaved(markdown);
      setMessage('폴더에 저장됨');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '파일을 저장할 수 없습니다.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function focusContent(start: number, end = start) {
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(start, end);
    });
  }

  function updateContent(next: string) {
    setMarkdown(showRaw ? next : concept.prefix + next);
    setMessage('');
    setError('');
  }

  function changeField(key: string, value: string) {
    if (!concept) return;
    concept.doc.set(key, value);
    const frontmatter = concept.doc.toString();
    setMarkdown(concept.bom + '---\n' + frontmatter + '---\n' + concept.body);
    setMessage('');
    setError('');
  }

  function insertLink(node: GraphNode) {
    if (link?.index === undefined || cursor === null) return;
    const replacement = wikiLink(path, node);
    const end = cursor + (content.slice(cursor).match(/^[^[\]\r\n]*\]\]/)?.[0].length ?? 0);
    updateContent(content.slice(0, link.index) + replacement + content.slice(end));
    setCursor(null);
    focusContent(link.index + replacement.length);
  }

  function openFormula() {
    if (saving || formula || !field.current) return;
    const minimum = showRaw ? concept?.prefix.length ?? 0 : 0;
    const start = Math.max(field.current.selectionStart, minimum);
    const end = Math.max(field.current.selectionEnd, start);
    setCursor(null);
    setFormula({ start, end, initialValue: content.slice(start, end) });
  }

  function insertFormula(latex: string, display: boolean) {
    if (!formula) return;
    const before = content.slice(0, formula.start);
    const after = content.slice(formula.end);
    const prefix = display && before ? (before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n') : '';
    const suffix = display && after ? (after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n') : '';
    const replacement = display ? prefix + '$$\n' + latex + '\n$$' + suffix : '$' + latex + '$';
    updateContent(before + replacement + after);
    setFormula(null);
    focusContent(before.length + replacement.length);
  }

  return <form className="markdown-editor" onSubmit={event => { event.preventDefault(); if (!formula) void save(); }} onKeyDown={event => {
    if (event.nativeEvent.isComposing) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 's') {
      event.preventDefault();
      if (!formula) event.currentTarget.requestSubmit();
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === 'e') {
      event.preventDefault();
      openFormula();
    }
    if (event.key === 'Escape') setCursor(null);
  }}>
    <div className="panel-title">
      <span><FilePenLine size={15}/>{path ? '개념 살펴보기' : '새 개념'}</span>
      <button type="button" className="icon-button small" aria-label="편집 닫기" disabled={saving} onClick={() => {
        if (!dirty || window.confirm('저장하지 않은 변경을 버릴까요?')) onClose();
      }}><X size={16}/></button>
    </div>
    <div className="editor-content">
      <fieldset disabled={saving || !!formula} className="editor-fields">
        {!showRaw && <div className="node-hero editor-hero">
          <label className="field-label">제목
            <input autoFocus required={!path} className="concept-title" value={concept.title} placeholder="예: 분수의 덧셈"
              onChange={event => changeField(concept.titleKey, event.target.value)}/>
          </label>
          <div className="concept-fields">
            <label className="field-label">유형
              <input value={concept.category} placeholder="예: 개념" onChange={event => changeField('유형', event.target.value)}/>
            </label>
            <label className="field-label">학년 / 학년군
              <input value={concept.grade} placeholder="예: 초3" onChange={event => changeField('학년', event.target.value)}/>
            </label>
          </div>
        </div>}
        {path && <p className="note-path">{path}</p>}
        <div className="section-caption editor-tools">
          <button type="button" className="text-button" disabled={!concept} onClick={() => { setRaw(!raw); setCursor(null); }}>
            {showRaw ? '양식 보기' : '원문 보기'}
          </button>
          <button type="button" className="text-button" aria-keyshortcuts="Control+Shift+E Meta+Shift+E" title="Ctrl/Cmd+Shift+E" onClick={openFormula}><Sigma size={14}/>수식</button>
        </div>
        {!concept && <p className="editor-error">원문의 YAML 형식을 고치면 양식으로 전환할 수 있습니다.</p>}
        <label className="field-label editor-markdown">{showRaw ? 'Markdown 원문' : '개념 설명'}
          <textarea ref={field} value={content} spellCheck={false} placeholder={showRaw ? undefined : '개념을 설명하고 예시를 적어 보세요.'}
            onSelect={event => setCursor(event.currentTarget.selectionStart === event.currentTarget.selectionEnd ? event.currentTarget.selectionStart : null)}
            onChange={event => { updateContent(event.target.value); setCursor(event.target.selectionStart); }}/>
        </label>
      </fieldset>
      {formula && <FormulaInput initialValue={formula.initialValue} onInsert={insertFormula} onCancel={() => {
        setFormula(null);
        focusContent(formula.start, formula.end);
      }}/>}

      {suggestions.length > 0 && <div className="editor-links" aria-label="링크 자동완성">
        {suggestions.map(node => <button key={node.id} type="button" onClick={() => insertLink(node)}>
          {node.title}<small>{node.relativePath}</small>
        </button>)}
      </div>}
    </div>
    <div className="editor-actions">
      <button className="primary-button" disabled={saving || !!formula || (!!path && !dirty)} type="submit"><Save size={15}/>{saving ? '저장 중' : '폴더에 저장'}</button>
      {error ? <p role="alert">{error}</p> : <p role="status">{dirty && !saving ? '저장하지 않은 변경' : message}</p>}
    </div>
  </form>;
}
