import { expect, test } from 'vitest';
import mapping from '../config/fields.json';
import { buildGradeHierarchy } from '../src/algorithms/gradeHierarchy';
import { buildGraph } from '../src/graph/builder';
import { parseNote } from '../src/parser/markdown';

test('grade order wins across grades and only same-grade hard links advance the stage', () => {
  const note = (title: string, grade: string, prerequisites = '') =>
    parseNote(title + '.md', '---\n학년: ' + grade + '\n---\n## 선수\n' + prerequisites, mapping);
  const graph = buildGraph([
    note('후학년', '초4'),
    note('기초', '초3', '- [[후학년]] (필수)'),
    note('심화', '초등학교 3학년', '- [[기초]] (필수)'),
    note('권장만', '초3', '- [[심화]] (권장)'),
    note('학년 범위', '초3~4'),
  ]);
  const layers = buildGradeHierarchy(graph);
  const layer = (name: string) => layers.get(name + '.md')!;
  expect(layer('기초').stage).toBe(0);
  expect(layer('심화').stage).toBe(1);
  expect(layer('권장만').stage).toBe(0);
  expect(layer('심화').row).toBeLessThan(layer('학년 범위').row);
  expect(layer('학년 범위').row).toBeLessThan(layer('후학년').row);
  expect(graph.nodes.find(node => node.title === '기초')?.depth).toBe(1);
  expect(graph.edges).toHaveLength(3);
});
