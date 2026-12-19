import { describe, test, expect } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mapping from '../config/fields.json';
import { parseNote } from '../src/parser/markdown';
import { buildGraph } from '../src/graph/builder';
import { filterGraph } from '../src/graph/filter';
import { readVault, hashVault } from '../server/reader';
const note = (name: string, hard: string[] = [], soft: string[] = [], rest = '') => parseNote(`${name}.md`, `---\n유형: 가상\n학년: 초3\n성취기준: [가상]\n---\n가상 설명 $a^2+b^2=c^2$.\n\n## 선수\n${hard.map(p => `- [[${p}]] (필수)`).join('\n')}\n${soft.map(p => `- [[${p}]] (권장)`).join('\n')}\n## 연계\n${rest}`, mapping);
const depths = (graph: ReturnType<typeof buildGraph>) => Object.fromEntries(graph.nodes.map(n => [n.title, n.depth]));

describe('선수 계층 엔진', () => {
  test('검토 상태와 대체 값이 함께 있는 필드만 누락 경고에서 제외한다', () => {
    const fields = { ...mapping, required: ['code', 'other'],
      requiredAlternatives: [{ field: 'code', substitute: 'related', statusField: 'status', statusValue: 'reviewed' }] };
    const diagnostics = (yaml: string) => parseNote('A.md', `---\n${yaml}\n---\n`, fields)
      .diagnostics.map(d => d.message);
    expect(diagnostics('code: []\nrelated: [C01]\nstatus: reviewed')).toEqual(['필수 메타데이터 누락: other']);
    const incomplete = ['related: [C01]', 'status: reviewed', "related: [' ']\nstatus: reviewed",
      'related: [C01, 1]\nstatus: reviewed', 'related: [C01]\nstatus: pending'];
    for (const yaml of incomplete) expect(diagnostics(yaml)).toContain('필수 메타데이터 누락: code');
  });
  test('단일 노드와 고립 노드', () => {
    const g = buildGraph([note('A')]); expect(depths(g)).toEqual({ A: 0 }); expect(g.analysis.isolated).toEqual(['A.md']);
  });
  test('직선형은 0, 1, 2이며 간선 방향은 선수 → 후속', () => {
    const g = buildGraph([note('A'), note('B', ['A']), note('C', ['B'])]);
    expect(depths(g)).toEqual({ A: 0, B: 1, C: 2 }); expect(g.edges[0]).toMatchObject({ source: 'A.md', target: 'B.md', type: 'hard' });
    expect(g.nodes[2].longestPrerequisitePath).toEqual(['A.md', 'B.md', 'C.md']);
  });
  test('여러 선수 중 최장 경로 +1', () => {
    const g = buildGraph([note('A'), note('B', ['A']), note('C'), note('D', ['B', 'C'])]);
    expect(depths(g)).toEqual({ A: 0, B: 1, C: 0, D: 2 }); expect(g.nodes[3].inDegree).toBe(2);
  });
  test('다이아몬드 위상 정렬과 SCC', () => {
    const g = buildGraph([note('D', ['B', 'C']), note('C', ['A']), note('B', ['A']), note('A')]);
    expect(depths(g)).toEqual({ D: 2, C: 1, B: 1, A: 0 });
    for (const edge of g.edges) expect(g.analysis.topologicalOrder.indexOf(edge.source)).toBeLessThan(g.analysis.topologicalOrder.indexOf(edge.target));
    expect(g.analysis.scc).toHaveLength(4);
  });
  test('순환과 그 후속은 미확정, 정상 부분은 유지하며 원래 간선 보존', () => {
    const g = buildGraph([note('A', ['B']), note('B', ['A']), note('C', ['B']), note('X'), note('Y', ['X'])]);
    expect(depths(g)).toEqual({ A: null, B: null, C: null, X: 0, Y: 1 }); expect(g.edges).toHaveLength(4);
    expect(g.nodes[2].depthStatus).toBe('blocked'); expect(g.analysis.cycles[0].sort()).toEqual(['A.md', 'B.md']);
  });
  test('자기 참조', () => {
    const g = buildGraph([note('A', ['A'])]); expect(g.nodes[0].depthStatus).toBe('cycle');
    expect(g.diagnostics.map(d => d.code)).toContain('self-reference'); expect(g.edges).toHaveLength(1);
  });
  test('없는 선수 노트와 후속은 depth 미확정', () => {
    const g = buildGraph([note('A', ['없음']), note('B', ['A']), note('C')]);
    expect(depths(g)).toEqual({ A: null, B: null, C: 0 }); expect(g.nodes[0].depthStatus).toBe('missing'); expect(g.edges).toHaveLength(1);
  });
  test('soft와 reference는 계층을 변경하지 않고 연계의 필수 표지도 reference', () => {
    const g = buildGraph([note('A', [], ['C']), note('B', ['A']), note('C', ['B'], [], '- [[A]] (필수)')]);
    expect(depths(g)).toEqual({ A: 0, B: 1, C: 2 }); expect(g.edges.filter(e => e.type === 'soft')).toHaveLength(1);
    expect(g.edges.filter(e => e.type === 'reference')).toHaveLength(1); expect(g.analysis.cycles).toHaveLength(0);
  });
  test('누락된 soft는 hard 계층을 무효화하지 않음', () => expect(buildGraph([note('A', [], ['없음'])]).nodes[0].depth).toBe(0));
  test('중복 간선과 hard/soft 중복을 진단', () => {
    const g = buildGraph([note('A'), note('B', ['A', 'A'], ['A'])]); expect(g.edges).toHaveLength(2);
    expect(g.diagnostics.map(d => d.code)).toEqual(expect.arrayContaining(['duplicate-edge', 'overlapping-relation']));
  });
  test('중복 ID를 진단하고 중복 노드를 계산에서 제외', () => {
    const g = buildGraph([note('A'), note('A')]); expect(g.nodes).toHaveLength(1); expect(g.diagnostics.map(d => d.code)).toContain('duplicate-node');
  });
  test('중복 제목은 경로로 구분하며 모호한 링크를 임의 연결하지 않음', () => {
    const g = buildGraph([note('폴더1/A'), note('폴더2/A'), note('B', ['A']), note('C', ['폴더2/A'])]);
    expect(g.nodes[2].depth).toBeNull(); expect(g.nodes[3].hardPrerequisites).toEqual(['폴더2/A.md']);
    expect(g.diagnostics.map(d => d.code)).toContain('duplicate-title'); expect(g.diagnostics.map(d => d.code)).toContain('ambiguous-link');
  });
  test('한국어·현재 폴더·상대 경로·별칭·헤딩·URI 인코딩', () => {
    const a = parseNote('기초/가상 각.md', '---\naliases: [가상 별칭]\n---\n설명', mapping);
    const b = note('심화/B', ['../기초/가상 각#정의|표시']); const c = note('C', ['가상 별칭']);
    const d = parseNote('D.md', '## 선수\n- [가상](기초/가상%20각.md) (필수)', mapping);
    const g = buildGraph([a, b, c, d], 'C:/fictional-vault');
    expect(g.nodes.slice(1).map(n => n.hardPrerequisites)).toEqual([['기초/가상 각.md'], ['기초/가상 각.md'], ['기초/가상 각.md']]);
    expect(decodeURIComponent(g.nodes[0].obsidianUri)).toContain('가상 각.md');
  });
  test('명시된 잘못된 경로를 파일명으로 추측하지 않음', () => {
    const g = buildGraph([note('A'), note('B', ['틀린폴더/A'])]); expect(g.nodes[1].depth).toBeNull();
  });
  test('학년 누락/학년군 및 LaTeX 본문 보존', () => {
    const a = parseNote('가상.md', '---\n유형: 가상\n---\n$$\\frac{1}{2}$$', mapping);
    expect(a.grade).toBeNull(); expect(a.body).toContain('$$\\frac{1}{2}$$'); expect(buildGraph([a]).nodes[0].depth).toBe(0);
    const b = parseNote('B.md', '---\n학년: 초5~6\n---\n설명', mapping); expect(b.grade).toBe('초5~6'); expect(b.schoolLevel).toBe('초등학교');
  });
  test.each(['---\na: [잘못된\n---\n본문', '---\n- 리스트\n---\n본문', '---\na: 1\na: 2\n---\n본문', '---\na: 1\n본문'])('YAML 오류도 노드와 경고를 보존: %s', text => {
    const a = parseNote('A.md', text, mapping); const g = buildGraph([a, note('B', ['A'])]);
    expect(a.valid).toBe(false); expect(g.nodes[0].depthStatus).toBe('invalid'); expect(g.nodes[1].depthStatus).toBe('blocked');
  });
  test('선수 절의 분류 없는 링크는 hard로 추정하지 않음', () => {
    const b = parseNote('B.md', '## 선수\n- [[A]]\n', mapping); const g = buildGraph([note('A'), b]);
    expect(g.edges[0].type).toBe('reference'); expect(g.nodes[1].depth).toBe(0); expect(g.diagnostics.map(d => d.code)).toContain('unmarked-prerequisite');
  });
  test('코드 블록·인라인 코드·외부 링크는 간선 아님', () => {
    const a = parseNote('A.md', '## 선수\n```md\n- [[없음]] (필수)\n```\n`[[없음2]]`\n<!-- [[숨긴링크]] (필수) -->\n[외부](https://example.com/test.md)\n[이미지](test.png)', mapping);
    expect(a.links).toHaveLength(0);
  });
  test('설정으로 frontmatter 관계 필드를 매핑하고 비정상 타입 진단', () => {
    const m = { ...mapping, hardPrerequisites: ['required'], softPrerequisites: ['helpful'] };
    const a = parseNote('A.md', '---\nrequired: [B]\nhelpful: C\n---\n본문', m);
    expect(a.links.map(l => l.type)).toEqual(['hard', 'soft']);
    expect(parseNote('A.md', '---\nrequired: 42\n---\n', m).valid).toBe(false);
  });
  test('필터 후 원래 계층·선택의 기반 ID를 보존', () => {
    const g = buildGraph([note('A'), note('B', ['A']), note('C', ['B'])]);
    const result = filterGraph(g, { query: 'C', categories: [], schoolLevel: '', grade: '', maxDepth: 10, edges: ['hard'], errorsOnly: false });
    expect(result.nodes).toHaveLength(1); expect(result.nodes[0].depth).toBe(2); expect(g.nodes[0].depth).toBe(0);
  });
  test('분리된 집단과 고립 노드', () => {
    const g = buildGraph([note('A'), note('B', ['A']), note('C'), note('D', ['C']), note('X')]);
    expect(g.analysis.components.map(c => c.length).sort()).toEqual([1, 2, 2]); expect(g.analysis.isolated).toEqual(['X.md']);
  });
  test('자동 중요도를 임의 값으로 대체하지 않음', () => expect(buildGraph([note('A')]).nodes[0].importance).toBeNull());
});

test('Reader 통합: 재귀 읽기, 한국어, 숨김 제외, 읽기 전후 해시 동일', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cosmos-fixture-'));
  try {
    await mkdir(path.join(root, '가상폴더')); await mkdir(path.join(root, '.obsidian'));
    await writeFile(path.join(root, '가상폴더/A.md'), '## 선수\n');
    await writeFile(path.join(root, 'B.md'), '## 선수\n- [[가상폴더/A]] (필수)');
    await writeFile(path.join(root, '.obsidian/hidden.md'), '제외');
    const before = await hashVault(root), { graph } = await readVault(root, mapping);
    expect(graph.nodes).toHaveLength(2); expect(graph.edges).toHaveLength(1); expect(await hashVault(root)).toEqual(before);
  } finally {
    const resolved = path.resolve(root), tempParent = path.resolve(os.tmpdir());
    if (path.dirname(resolved) !== tempParent || !path.basename(resolved).startsWith('cosmos-fixture-')) throw new Error('Unexpected fixture directory');
    await rm(resolved, { recursive: true, force: true });
  }
});
