import type { NoteBundle } from './portable';
// Entirely fictional teaching example. No Vault files or relations are copied.
const examples: [string, string[], string[], string][] = [
  ['01 가상 기초/가상 씨앗', [], [], '그래프 조작을 연습하기 위한 가상 데이터입니다. 실제 교육과정의 선수 관계를 뜻하지 않습니다.'],
  ['01 가상 기초/가상 줄기', ['가상 씨앗'], [], '필수 선수 관계를 따라 계층이 한 단계 올라갑니다.'],
  ['01 가상 기초/가상 잎', ['가상 씨앗'], [], '같은 선수를 가진 두 개념은 같은 높이에 놓입니다.'],
  ['02 가상 확장/가상 가지', ['가상 줄기', '가상 잎'], [], '여러 선수가 있으면 가장 높은 선수의 높이에 1을 더합니다.'],
  ['02 가상 확장/가상 꽃', ['가상 줄기'], ['가상 잎'], '점선인 권장 선수는 높이 계산을 바꾸지 않습니다.'],
  ['02 가상 확장/가상 열매', ['가상 가지', '가상 꽃'], [], '검색하거나 노드를 눌러 연결을 확인해 보세요. 수식 예제: $a^2+b^2=c^2$.'],
  ['03 가상 탐험/가상 숲', ['가상 열매'], [], '내 노트 버튼에서 실제 Markdown 파일을 기기 안에서 읽을 수 있습니다.'],
];
export const demoBundle: NoteBundle = { format: 'cosmos-notes', version: 1, notes: examples.map(([name, hard, soft, body]) => ({ relativePath: `${name}.md`, markdown: `---\n유형: 가상 예제\n학년: 예제\n성취기준: [가상]\n---\n${body}\n\n## 선수\n${hard.map(v => `- [[${v}]] (필수)`).join('\n')}\n${soft.map(v => `- [[${v}]] (권장)`).join('\n')}\n\n## 연계\n` })) };
