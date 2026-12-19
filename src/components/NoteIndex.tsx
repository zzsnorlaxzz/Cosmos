import { useMemo } from 'react';
import type { GraphNode } from '../types';

export function propertyText(value: unknown): string {
  if (value == null) return '—';
  if (Array.isArray(value)) return value.length ? value.map(propertyText).join(', ') : '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

interface Props {
  nodes: GraphNode[];
  view: 'table' | 'list';
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function NoteIndex({ nodes, view, selectedId, onSelect }: Props) {
  const { rows, properties } = useMemo(() => ({
    rows: [...nodes].sort((a, b) =>
      (a.depth ?? Infinity) - (b.depth ?? Infinity) || a.title.localeCompare(b.title, 'ko')),
    properties: [...new Set(nodes.flatMap(node => Object.keys(node.metadata ?? {})))],
  }), [nodes]);

  if (!rows.length) return <div className="note-index"><p>현재 필터에 맞는 개념이 없습니다.</p></div>;

  const noteButton = (node: GraphNode) => <button type="button" aria-current={node.id === selectedId ? 'true' : undefined}
    onClick={() => onSelect(node.id)}>{node.title}</button>;

  return <div className="note-index" tabIndex={0} aria-label={view === 'table' ? '노트 표' : '노트 목록'}>
    {view === 'table' ? <table>
      <thead><tr><th scope="col">개념</th><th scope="col">계층</th><th scope="col">범주</th>
        {properties.map(key => <th scope="col" key={key}>{key}</th>)}</tr></thead>
      <tbody>{rows.map(node => <tr key={node.id}>
        <th scope="row">{noteButton(node)}<small>{node.relativePath}</small></th>
        <td>{node.depth ?? '미확정'}</td><td>{node.category}</td>
        {properties.map(key => <td key={key}>{Object.hasOwn(node.metadata ?? {}, key) ? propertyText(node.metadata[key]) : '—'}</td>)}
      </tr>)}</tbody>
    </table> : <ul>{rows.map(node => <li key={node.id}>
      {noteButton(node)}<small>{node.category} · {node.depth === null ? '계층 미확정' : '계층 ' + node.depth}</small>
    </li>)}</ul>}
  </div>;
}
