import { basename, dirname, joinPath, absoluteNotePath } from '../parser/paths';
import type { ParsedNote, GraphNode, GraphEdge, GraphData, Diagnostic } from '../types';
import { normalizePath } from '../parser/markdown';
import { analyzeHierarchy } from '../algorithms/hierarchy';

const key = (value: string) => normalizePath(value).toLocaleLowerCase('en-US');
export function createNoteLinkResolver(notes: Pick<ParsedNote, 'id' | 'title' | 'aliases'>[]) {
  const canonical = new Map<string, string[]>(), names = new Map<string, Set<string>>();
  for (const note of notes) {
    const path = key(note.id.replace(/\.md$/i, ''));
    canonical.set(path, [...canonical.get(path) ?? [], note.id]);
    for (const name of [basename(note.id), note.title, ...note.aliases]) {
      const normalized = key(name);
      const ids = names.get(normalized) ?? new Set<string>();
      ids.add(note.id);
      names.set(normalized, ids);
    }
  }
  return (target: string, from: string) => {
    const name = normalizePath(target).replace(/\.md$/i, '');
    for (const candidate of [joinPath(dirname(from), name), name]) {
      const found = canonical.get(key(candidate));
      if (found) return found;
    }
    return name.includes('/') ? [] : [...names.get(key(name)) ?? []];
  };
}
export function buildGraph(notes: ParsedNote[], vaultRoot = ''): GraphData {
  const started = performance.now(), diagnostics: Diagnostic[] = notes.flatMap(n => n.diagnostics);
  const unique: ParsedNote[] = [], seenIds = new Set<string>();
  for (const note of notes) {
    if (seenIds.has(note.id)) { diagnostics.push({ code: 'duplicate-node', severity: 'error', nodeId: note.id, message: '중복 노드 ID' }); continue; }
    seenIds.add(note.id); unique.push(note);
  }
  const resolve = createNoteLinkResolver(unique);
  const titles = new Map<string, string[]>();
  for (const note of unique) titles.set(key(note.title), [...titles.get(key(note.title)) ?? [], note.id]);
  for (const group of titles.values()) if (group.length > 1) for (const nodeId of group) diagnostics.push({ code: 'duplicate-title', severity: 'warning', nodeId, message: `중복 제목: ${group.length}개 노트. 경로로 구분합니다.` });
  const nodes: GraphNode[] = unique.map(note => ({
    id: note.id, title: note.title, relativePath: note.relativePath, aliases: note.aliases,
    category: note.category, schoolLevel: note.schoolLevel, grade: note.grade, tags: note.tags,
    body: note.body, description: note.description, metadata: note.metadata, manualImportance: note.manualImportance,
    hardPrerequisites: [], softPrerequisites: [], references: [], depth: null,
    depthStatus: note.valid ? 'confirmed' : 'invalid', inDegree: 0, outDegree: 0,
    // Structural importance is intentionally unknown until Phase 3's full metric system.
    importance: null, longestPrerequisitePath: [],
    obsidianUri: vaultRoot ? `obsidian://open?path=${encodeURIComponent(absoluteNotePath(vaultRoot, note.relativePath))}` : '',
  }));
  const byId = new Map(nodes.map(n => [n.id, n])), edges: GraphEdge[] = [], seenEdges = new Set<string>();
  for (const note of unique) for (const link of note.links) {
    const candidates = resolve(link.target, note.id);
    if (candidates.length !== 1) {
      const missing = candidates.length === 0;
      diagnostics.push({ code: missing ? 'missing-link' : 'ambiguous-link', severity: link.type === 'hard' ? 'error' : 'warning', nodeId: note.id, target: link.target, message: `${missing ? '찾을 수 없는' : '대상이 모호한'} ${link.type} 링크: ${link.target}` });
      if (link.type === 'hard' && byId.get(note.id)!.depthStatus === 'confirmed') byId.get(note.id)!.depthStatus = 'missing';
      continue;
    }
    const source = candidates[0], target = note.id;
    const id = JSON.stringify([source, target, link.type]);
    if (seenEdges.has(id)) { diagnostics.push({ code: 'duplicate-edge', severity: 'warning', nodeId: target, target: source, message: `중복 ${link.type} 관계 (간선 1개로 표시)` }); continue; }
    seenEdges.add(id); edges.push({ id, source, target, type: link.type, evidence: link.evidence });
    if (source === target) diagnostics.push({ code: 'self-reference', severity: link.type === 'hard' ? 'error' : 'warning', nodeId: target, message: `${link.type} 자기 참조` });
    byId.get(target)![link.type === 'hard' ? 'hardPrerequisites' : link.type === 'soft' ? 'softPrerequisites' : 'references'].push(source);
    if (link.type === 'hard') { byId.get(source)!.outDegree++; byId.get(target)!.inDegree++; }
  }
  for (const node of nodes) for (const source of node.softPrerequisites) if (node.hardPrerequisites.includes(source)) diagnostics.push({ code: 'overlapping-relation', severity: 'warning', nodeId: node.id, target: source, message: '동일 개념이 hard와 soft에 모두 지정되어 있습니다.' });
  const analysis = analyzeHierarchy(nodes, edges);
  for (const group of analysis.cycles) for (const nodeId of group) diagnostics.push({ code: 'cycle', severity: 'error', nodeId, message: `직접 선수 관계 순환 (${group.length}개 노드)` });
  for (const nodeId of analysis.isolated) diagnostics.push({ code: 'isolated', severity: 'warning', nodeId, message: '해석 가능한 연결이 없는 고립 노드' });
  for (const node of nodes) if (node.depthStatus === 'blocked') diagnostics.push({ code: 'blocked-depth', severity: 'warning', nodeId: node.id, message: '선수 노드의 순환·누락·오류로 계층을 확정할 수 없습니다.' });
  return { nodes, edges, diagnostics, analysis, updatedAt: new Date().toISOString(), timings: { readMs: 0, buildMs: performance.now() - started, importanceMs: null } };
}
