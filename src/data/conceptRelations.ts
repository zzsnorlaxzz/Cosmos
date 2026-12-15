import type { EdgeType, GraphNode } from '../types';

export type ConceptRelation = { type: EdgeType; link: string };
export const relationLabels: Record<EdgeType, string> = { hard: '필수 선수', soft: '권장 선수', reference: '일반 참조' };

const start = '<!-- cosmos:connections -->';
const end = '<!-- /cosmos:connections -->';

export function wikiLink(from: string | null, to: GraphNode) {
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

export function writeConceptRelations(description: string, relations: ConceptRelation[]) {
  if (!relations.length) return description;
  const prerequisites = relations.flatMap(({ type, link }) =>
    type === 'reference' ? [] : ['- ' + link + (type === 'hard' ? ' (필수)' : ' (권장)')]);
  const references = relations.flatMap(({ type, link }) => type === 'reference' ? ['- ' + link] : []);
  const sections = [
    prerequisites.length ? ['## 선수', '', ...prerequisites].join('\n') : '',
    references.length ? ['## 참조', '', ...references].join('\n') : '',
  ].filter(Boolean);
  return (description ? description + '\n\n' : '') + [start, ...sections, end].join('\n');
}

export function readConceptRelations(markdown: string) {
  const original = { description: markdown, relations: [] as ConceptRelation[] };
  const body = markdown.replace(/\n+$/, '');
  const startAt = body.lastIndexOf(start + '\n');
  if (startAt < 0 || !body.endsWith('\n' + end) || (startAt > 0 && !body.slice(0, startAt).endsWith('\n\n'))) return original;

  const description = startAt ? body.slice(0, startAt - 2) : '';
  const relations: ConceptRelation[] = [];
  for (const line of body.slice(startAt + start.length + 1, -end.length - 1).split('\n')) {
    if (!line || line === '## 선수' || line === '## 참조') continue;
    const match = line.match(/^- (\[\[[^\]\r\n]+\]\])(?: \((필수|권장)\))?$/);
    if (!match) return original;
    relations.push({ type: match[2] === '필수' ? 'hard' : match[2] === '권장' ? 'soft' : 'reference', link: match[1] });
  }
  // Only split a block whose exact structure can be reconstructed without dropping text.
  return writeConceptRelations(description, relations) === body ? { description, relations } : original;
}

export function splitWikiLink(link: string) {
  const [target, label] = link.slice(2, -2).split('|');
  try { return { target: decodeURIComponent(target), label }; }
  catch { return { target, label }; }
}
