import type { GraphData, GraphNode } from '../types';
import { analyzeHierarchy } from './hierarchy';

interface GradeGroup {
  label: string;
  order: number;
  nodes: GraphNode[];
}

export interface GradeLayer {
  grade: string;
  stage: number | null;
  row: number;
  bandStart: number;
  gradeOrder: number;
}

function gradeKey(grade: string | null) {
  const normalized = grade?.trim().replace(/초등학교|중학교|고등학교/g, school => school[0])
    .replace(/학년|\s+/g, '');
  const match = normalized?.match(/^([초중고])([1-6])(?:[~～–-](?:\1)?([1-6]))?$/);
  if (!match) return { label: grade?.trim() || '학년 미상', order: Infinity };
  const [, school, start, end = start] = match;
  const first = Number(start), last = Number(end);
  if (last < first || (school !== '초' && last > 3)) return { label: grade!.trim(), order: Infinity };
  return {
    label: school + first + (first === last ? '' : '–' + last),
    order: '초중고'.indexOf(school) * 100 + first * 10 + last,
  };
}

export function buildGradeHierarchy(graph: Pick<GraphData, 'nodes' | 'edges'>) {
  const groups = new Map<string, GradeGroup>();
  const gradeByNode = new Map<string, string>();
  for (const node of graph.nodes) {
    const key = gradeKey(node.grade);
    const group = groups.get(key.label) ?? { ...key, nodes: [] };
    group.nodes.push(node);
    groups.set(key.label, group);
    gradeByNode.set(node.id, key.label);
  }

  const sameGrade = (a: string, b: string) => gradeByNode.get(a) === gradeByNode.get(b);
  const local: GraphNode[] = graph.nodes.map(node => ({
    ...node,
    depth: null,
    depthStatus: node.depthStatus === 'missing' || node.depthStatus === 'invalid' ? node.depthStatus : 'confirmed' as const,
    hardPrerequisites: node.hardPrerequisites.filter(parent => sameGrade(node.id, parent)),
    longestPrerequisitePath: [],
  }));
  analyzeHierarchy(local, graph.edges.filter(edge => edge.type === 'hard' && sameGrade(edge.source, edge.target)));
  const stageByNode = new Map(local.map(node => [node.id, node.depth]));
  const layers = new Map<string, GradeLayer>();
  let bandStart = 0;
  for (const group of [...groups.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'ko'))) {
    const maxStage = Math.max(0, ...group.nodes.map(node => stageByNode.get(node.id) ?? 0));
    const unresolved = group.nodes.some(node => stageByNode.get(node.id) === null);
    const gradeOrder = bandStart;
    for (const node of group.nodes) {
      const stage = stageByNode.get(node.id) ?? null;
      const row = bandStart + (stage ?? maxStage + 1);
      layers.set(node.id, { grade: group.label, stage, row, bandStart, gradeOrder });
    }
    // Leave a small gutter past the final row of each grade.
    bandStart += maxStage + (unresolved ? 2 : 1) + 0.25;
  }
  return layers;
}
