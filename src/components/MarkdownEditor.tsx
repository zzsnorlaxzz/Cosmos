import { lazy, Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Download, FilePenLine, Maximize2, Minimize2, Save, Sigma, X } from 'lucide-react';
import type { Ref } from 'react';
import type { EdgeType, GraphNode } from '../types';

import { filenameFromTitle, readConceptMarkdown } from '../data/conceptMarkdown';
import { createNoteLinkResolver } from '../graph/builder';
import { parseNote } from '../parser/markdown';
import mapping from '../../config/fields.json';
import { readConceptRelations, splitWikiLink, wikiLink, writeConceptRelations } from '../data/conceptRelations';
import ConceptConnections, { type VisibleRelation } from './ConceptConnections';
import FormulaInput from './FormulaInput';
import type { DescriptionEditorHandle, FormulaSelection } from './DescriptionEditor';

const DescriptionEditor = lazy(() => import('./DescriptionEditor'));

export interface ConceptEditorHandle { selectGraphNode: (node: GraphNode) => void; }

interface Props {
  ref?: Ref<ConceptEditorHandle>;
  graphPicking: boolean;
  onGraphPicking: (picking: boolean) => void;
  saveToFolder: boolean;
  focusHierarchy?: boolean;
  initialPath: string | null;
  initialMarkdown?: string;
  nodes: GraphNode[];
  onSave: (path: string | null, filename: string, markdown: string) => Promise<string>;
  onClose: () => void;
}

export default function MarkdownEditor({ ref, graphPicking, onGraphPicking, saveToFolder, focusHierarchy, initialPath, initialMarkdown, nodes, onSave, onClose }: Props) {
  const [path, setPath] = useState(initialPath);
  const [markdown, setMarkdown] = useState(() => (initialMarkdown ?? '').replace(/\r\n?/g, '\n'));
  const [lastSaved, setLastSaved] = useState(markdown);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const [raw, setRaw] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [formula, setFormula] = useState<FormulaSelection | null>(null);
  const concept = useMemo(() => readConceptMarkdown(markdown, path), [markdown, path]);
  const showRaw = raw || !concept;
  const body = concept?.body ?? '';
  const { description, relations } = useMemo(() => readConceptRelations(body), [body]);
  const [kind, setKind] = useState<EdgeType>('hard');
  const content = showRaw ? markdown : description;
  const from = path ?? '새 개념.md';
  const candidates = useMemo(() => nodes.filter(node => node.id !== path), [nodes, path]);
  const resolve = useMemo(() => createNoteLinkResolver(nodes), [nodes]);
  const visibleRelations = useMemo(() => {
    if (!concept) return [];
    const visible: VisibleRelation[] = [];
    const relationKey = (type: EdgeType, path: string) => type + ':' + path;
    const seen = new Set<string>();
    const byId = new Map(nodes.map(node => [node.id, node]));
    function add(type: EdgeType, name: string, label?: string, edit?: VisibleRelation['edit']) {
      const ids = resolve(name, from);
      const node = ids.length === 1 ? byId.get(ids[0]) : undefined;
      const path = node?.relativePath ?? name;
      const key = relationKey(type, path);
      if (seen.has(key)) return;
      seen.add(key);
      visible.push({ type, label: node?.title ?? label ?? name, path, edit });
    }
    const lines = description.split('\n');
    for (const link of parseNote(from, concept.prefix + description, mapping).links) {
      const line = lines.findIndex(value => value.trim() === link.evidence);
      const standalone = line >= 0 && lines[line].match(/^[-*+] \[\[[^\]]+\]\] \((필수|권장)\)(?!.*\[\[)/)
        && !lines.slice(line + 1).some(value => value.trim() === link.evidence);
      add(link.type, link.target, undefined, standalone && link.type !== 'reference' ? { line } : undefined);
    }
    relations.forEach(({ type, link }, index) => {
      const { target, label } = splitWikiLink(link);
      add(type, target, label, { index });
    });
    return visible;
  }, [concept, description, from, nodes, relations, resolve]);
  const field = useRef<HTMLTextAreaElement>(null);
  const descriptionEditor = useRef<DescriptionEditorHandle>(null);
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
    onGraphPicking(false);
    setError('');
    setMessage('');
    setCursor(null);
    try {
      const originalUsesCRLF = initialMarkdown?.includes('\r\n') && !initialMarkdown.replace(/\r\n/g, '').includes('\n');
      const filename = path ?? filenameFromTitle(concept?.title ?? '');
      if (!filename) throw new Error('파일 이름으로 사용할 개념 제목을 입력하세요.');
      if (relations.length) {
        const savedLinks = parseNote(from, markdown, mapping).links;
        const missing = relations.some(({ type, link }) => {
          const { target } = splitWikiLink(link);
          return !savedLinks.some(candidate => candidate.type === type && candidate.target === target);
        });
        if (missing) throw new Error('연결을 저장할 수 없습니다. 설명의 코드 블록이나 주석을 닫아 주세요.');
      }
      const savedPath = await onSave(path, filename, originalUsesCRLF ? markdown.replace(/\n/g, '\r\n') : markdown);
      setPath(savedPath);
      setLastSaved(markdown);
      setMessage(saveToFolder ? '폴더에 저장됨' : 'Markdown 다운로드를 시작했습니다.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '파일을 저장할 수 없습니다.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function focusContent(start: number, end = start) {
    requestAnimationFrame(() => {
      if (field.current) {
        field.current.focus();
        field.current.setSelectionRange(start, end);
      } else {
        descriptionEditor.current?.focusRange(start, end);
      }
    });
  }

  function updateContent(next: string) {
    setMarkdown(showRaw ? next : concept.prefix + writeConceptRelations(next, relations));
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

  function addRelation(node: GraphNode) {
    if (!concept || showRaw || formula || saving) return;
    onGraphPicking(false);
    const previous = visibleRelations.find(relation => relation.path === node.relativePath && relation.type === kind);
    if (node.id === path || previous) {
      setError(node.id === path ? '현재 작성 중인 개념은 선택할 수 없습니다.' : '이미 연결한 개념입니다.');
      return;
    }
    const next = [...relations, { type: kind, link: wikiLink(path, node) }];
    const updated = concept.prefix + writeConceptRelations(description, next);
    const parsed = parseNote(from, updated, mapping);
    if (!parsed.links.some(link => link.type === kind && resolve(link.target, from).includes(node.id))) {
      setError('설명의 코드 블록이나 주석이 닫혀 있는지 확인하세요.');
      return;
    }
    setMarkdown(updated);
    setError('');
    setMessage('');
    setCursor(null);
  }

  function editRelation(edit: NonNullable<VisibleRelation['edit']>, next?: 'hard' | 'soft') {
    if (!concept) return;
    if ('index' in edit) {
      const updated = relations.flatMap((relation, index) =>
        index === edit.index ? next ? [{ ...relation, type: next }] : [] : [relation]);
      setMarkdown(concept.prefix + writeConceptRelations(description, updated));
    } else {
      const lines = description.split('\n');
      if (next) {
        const marker = next === 'hard' ? '필수' : '권장';
        lines[edit.line] = lines[edit.line].replace(/^([-*+] \[\[[^\]]+\]\] )\((필수|권장)\)/, '$1(' + marker + ')');
      } else {
        lines.splice(edit.line, 1);
      }
      setMarkdown(concept.prefix + writeConceptRelations(lines.join('\n'), relations));
    }
    if (next) setKind(next);
    setError('');
    setMessage('');
  }

  useImperativeHandle(ref, () => ({ selectGraphNode: addRelation }));

  function editFormula(selection: FormulaSelection) {
    if (saving || formula) return;
    onGraphPicking(false);
    setCursor(null);
    setFormula(selection);
  }

  function openFormula() {
    const selection = field.current
      ? { start: field.current.selectionStart, end: field.current.selectionEnd }
      : descriptionEditor.current?.selection();
    if (!selection) return;
    const minimum = showRaw ? concept?.prefix.length ?? 0 : 0;
    const start = Math.max(selection.start, minimum);
    const end = Math.max(selection.end, start);
    editFormula({ start, end, initialValue: content.slice(start, end) });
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

  return <form className={'markdown-editor' + (expanded ? ' expanded-editor' : '')} onSubmit={event => { event.preventDefault(); if (!formula) void save(); }} onKeyDown={event => {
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
    if (event.key === 'Escape') { setCursor(null); if (graphPicking) onGraphPicking(false); }
  }}>
    <div className="panel-title">
      <span><FilePenLine size={15}/>{path ? '개념 편집' : '새 개념'}</span>
      <div className="note-header-actions">
        <button type="button" className="icon-button small expand-editor-button" aria-label={expanded ? '기본 크기로 돌아가기' : '편집창 넓히기'} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
        </button>
        <button type="button" className="icon-button small" aria-label="편집 닫기" disabled={saving} onClick={() => {
          if (!dirty || window.confirm('저장하지 않은 변경을 버릴까요?')) onClose();
        }}><X size={16}/></button>
      </div>
    </div>
    <div className="editor-content">
      <fieldset disabled={saving || !!formula} className="editor-fields">
        {!showRaw && <div className="node-hero editor-hero">
          <label className="field-label">제목
            <input autoFocus={!focusHierarchy} required={!path} className="concept-title" value={concept.title} placeholder="예: 분수의 덧셈"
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
          <button type="button" className="text-button" disabled={!concept} onClick={() => { setRaw(!raw); setCursor(null); onGraphPicking(false); }}>
            {showRaw ? '양식 보기' : '원문 보기'}
          </button>
          <button type="button" className="text-button" aria-keyshortcuts="Control+Shift+E Meta+Shift+E" title="Ctrl/Cmd+Shift+E" onClick={openFormula}><Sigma size={14}/>수식</button>
        </div>
        {!concept && <p className="editor-error">원문의 YAML 형식을 고치면 양식으로 전환할 수 있습니다.</p>}
        {showRaw ? <label className="field-label editor-markdown">Markdown 원문
          <textarea ref={field} value={content} spellCheck={false}
            onSelect={event => setCursor(event.currentTarget.selectionStart === event.currentTarget.selectionEnd ? event.currentTarget.selectionStart : null)}
            onChange={event => { updateContent(event.target.value); setCursor(event.target.selectionStart); }}/>
        </label> : <Suspense fallback={<p className="muted">설명 편집기를 준비하고 있습니다…</p>}>
          <DescriptionEditor ref={descriptionEditor} value={content} disabled={saving || !!formula}
            onChange={updateContent} onCursor={setCursor} onEditFormula={editFormula}/>
        </Suspense>}
        {suggestions.length > 0 && <div className="editor-links" aria-label="링크 자동완성">
          {suggestions.map(node => <button key={node.id} type="button" onClick={() => insertLink(node)}>
            {node.title}<small>{node.relativePath}</small>
          </button>)}
        </div>}
        {!showRaw && <ConceptConnections nodes={candidates} relations={visibleRelations} kind={kind} onKind={setKind}
          picking={graphPicking} onPick={onGraphPicking} onAdd={addRelation} onEdit={editRelation} focusOnMount={focusHierarchy}/>}
      </fieldset>
      {formula && <FormulaInput initialValue={formula.initialValue} initialDisplay={formula.display} editing={formula.display !== undefined}
        onInsert={insertFormula} onCancel={() => {
          setFormula(null);
          focusContent(formula.start, formula.end);
        }}/>}
    </div>
    <div className="editor-actions">
      <button className="primary-button" disabled={saving || !!formula || (!!path && !dirty)} type="submit">{saveToFolder ? <Save size={15}/> : <Download size={15}/>}
        {saving ? '저장 중' : saveToFolder ? '폴더에 저장' : 'Markdown 내려받기'}</button>
      {error ? <p role="alert">{error}</p> : <p role="status">{dirty && !saving ? '저장하지 않은 변경' : message}</p>}
    </div>
  </form>;
}
