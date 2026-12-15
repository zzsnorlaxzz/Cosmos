import { useEffect, useRef, useState } from 'react';
import { FilePenLine, Save, X } from 'lucide-react';
import type { GraphNode } from '../types';

const template = '---\n제목: \n유형: \n학년: \n성취기준: []\n---\n\n\n## 선수\n';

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
  const [filename, setFilename] = useState('');
  const [markdown, setMarkdown] = useState(() => (initialMarkdown ?? template).replace(/\r\n?/g, '\n'));
  const [lastSaved, setLastSaved] = useState(markdown);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const inFlight = useRef(false);
  const dirty = markdown !== lastSaved || (!path && filename.trim() !== '');
  const link = cursor === null ? null : markdown.slice(0, cursor).match(/\[\[([^\[\]|\r\n]*)$/);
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

  function insertLink(node: GraphNode) {
    if (!link || cursor === null) return;
    const replacement = wikiLink(path, node);
    const end = cursor + (markdown.slice(cursor).match(/^[^[\]\r\n]*\]\]/)?.[0].length ?? 0);
    setMarkdown(markdown.slice(0, link.index) + replacement + markdown.slice(end));
    setCursor(null);
    setMessage('');
    requestAnimationFrame(() => {
      const position = (link.index ?? 0) + replacement.length;
      field.current?.focus();
      field.current?.setSelectionRange(position, position);
    });
  }

  return <form className="markdown-editor" onSubmit={event => { event.preventDefault(); void save(); }} onKeyDown={event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      if (!event.nativeEvent.isComposing) event.currentTarget.requestSubmit();
    }
    if (event.key === 'Escape') setCursor(null);
  }}>
    <div className="panel-title">
      <span><FilePenLine size={15}/>{path ? 'Markdown 편집' : '개념 추가'}</span>
      <button type="button" className="icon-button small" aria-label="편집 닫기" disabled={saving} onClick={() => {
        if (!dirty || window.confirm('저장하지 않은 변경을 버릴까요?')) onClose();
      }}><X size={16}/></button>
    </div>
    <div className="editor-content">
      {path ? <p className="note-path">{path}</p> : <label className="field-label">파일 이름
        <input autoFocus value={filename} placeholder="예: 분수의 덧셈" required disabled={saving} onChange={event => setFilename(event.target.value)}/>
      </label>}
      <label className="field-label editor-markdown">Markdown 원문
        <textarea ref={field} value={markdown} disabled={saving} spellCheck={false}
          onSelect={event => setCursor(event.currentTarget.selectionStart === event.currentTarget.selectionEnd ? event.currentTarget.selectionStart : null)}
          onChange={event => {
            setMarkdown(event.target.value);
            setCursor(event.target.selectionStart);
            setMessage('');
            setError('');
          }}/>
      </label>
      {suggestions.length > 0 && <div className="editor-links" aria-label="링크 자동완성">
        {suggestions.map(node => <button key={node.id} type="button" onClick={() => insertLink(node)}>
          {node.title}<small>{node.relativePath}</small>
        </button>)}
      </div>}
    </div>
    <div className="editor-actions">
      <button className="primary-button" disabled={saving || (!!path && !dirty)} type="submit"><Save size={15}/>{saving ? '저장 중' : '폴더에 저장'}</button>
      {error ? <p role="alert">{error}</p> : <p role="status">{dirty && !saving ? '저장하지 않은 변경' : message}</p>}
    </div>
  </form>;
}
