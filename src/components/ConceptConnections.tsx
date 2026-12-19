import { useEffect, useRef, useState } from 'react';
import { MousePointer2, Search, X } from 'lucide-react';
import { relationLabels } from '../data/conceptRelations';
import type { EdgeType, GraphNode } from '../types';

export interface VisibleRelation {
  type: EdgeType;
  label: string;
  path: string;
  edit?: { index: number } | { line: number };
}

interface Props {
  nodes: GraphNode[];
  relations: VisibleRelation[];
  kind: EdgeType;
  picking: boolean;
  onKind: (kind: EdgeType) => void;
  onPick: (picking: boolean) => void;
  onAdd: (node: GraphNode) => void;
  onEdit: (edit: NonNullable<VisibleRelation['edit']>, next?: 'hard' | 'soft') => void;
  focusOnMount?: boolean;
}

export default function ConceptConnections({ nodes, relations, kind, picking, onKind, onPick, onAdd, onEdit, focusOnMount }: Props) {
  const [query, setQuery] = useState('');
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusOnMount) section.current?.focus();
  }, [focusOnMount]);
  const search = query.trim().toLocaleLowerCase();
  const selected = relations.filter(relation => relation.type === kind);
  const matches = search && !picking ? nodes.filter(node =>
    !selected.some(relation => relation.path === node.relativePath) &&
    [node.title, node.relativePath, ...node.aliases].some(value => value.toLocaleLowerCase().includes(search))
  ).slice(0, 6) : [];

  return <section ref={section} tabIndex={-1} className="concept-connections" aria-label="개념 연결">
    <h3>개념 연결</h3>
    <p className="muted small-copy">필수 선수를 바꾸고 저장하면 계층이 다시 계산됩니다.</p>
    <div className="connection-tools">
      <select aria-label="연결 종류" value={kind} onChange={event => onKind(event.target.value as EdgeType)}>
        {Object.entries(relationLabels).map(([value, label]) =>
          <option value={value} key={value}>{label}</option>)}
      </select>
      <button type="button" aria-pressed={picking} disabled={!nodes.length} onClick={() => onPick(!picking)}>
        <MousePointer2 size={14}/>{picking ? '그래프 선택 취소' : '그래프에서 선택'}
      </button>
    </div>
    <label className="connection-search"><Search size={15}/><input aria-label="연결할 개념 검색" value={query} placeholder="제목이나 이름으로 검색"
      onChange={event => setQuery(event.target.value)} onKeyDown={event => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (matches.length !== 1) return;
        onAdd(matches[0]); setQuery('');
      }}/></label>
    {search && !picking && (matches.length ? <div className="editor-links">
      {matches.map(node => <button key={node.id} type="button" onClick={() => { onAdd(node); setQuery(''); }}>
        {node.title}<small>{node.relativePath}</small>
      </button>)}
    </div> : <p className="muted small-copy">연결할 개념을 찾지 못했습니다.</p>)}
    {selected.length > 0 && <ul className="connection-list" aria-label={relationLabels[kind] + ' 목록'}>
      {selected.map(({ path, label, edit }, index) => <li key={path + ':' + index}>
        <span title={path}>{label}</span>
        {edit && kind !== 'reference' && <button className="text-button" type="button"
          disabled={relations.some(relation => relation.path === path && relation.type === (kind === 'hard' ? 'soft' : 'hard'))}
          onClick={() => onEdit(edit, kind === 'hard' ? 'soft' : 'hard')}>{kind === 'hard' ? '권장으로' : '필수로'}</button>}
        {edit && <button className="icon-button small" type="button" aria-label={label + ' 연결 해제'} onClick={() => onEdit(edit)}><X size={14}/></button>}
      </li>)}
    </ul>}
  </section>;
}
