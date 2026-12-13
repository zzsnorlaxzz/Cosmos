# Phase 0 설계 / 구현 계획

## 범위
이번 개발은 Phase 0 → Phase 1 → Phase 2 MVP까지 수행한다. Phase 3의 중요도 가중치 조정·고급 물리 제어, Phase 4의 경로 탐색·진단 내보내기, Phase 5의 파일 감시·증분 갱신은 후속 범위다. 원본을 수정하는 코드는 만들지 않는다.

## 데이터 계약
노드 ID는 루트 기준 상대 경로(확장자 포함, 슬래시 통일)다. title은 설정된 제목 필드 → H1 → 파일명 순서로 추출한다. aliases·category·schoolLevel·grade·tags·body·description·hardPrerequisites·softPrerequisites·references·depth·depthStatus·inDegree·outDegree·importance를 제공한다. category가 없으면 첫 폴더를 사용한다. 학년군 문자열을 그대로 보존하며 학교급은 설정된 접두어로만 파생한다. 학년 정보가 없는 경우 null이다.

관계에는 source·target·type·evidence를 보존한다. 본문 `## 선수` 안에서 `(필수)`는 hard, `(권장)`은 soft다. 표시가 없는 선수 링크는 경고와 reference로 남긴다. 그 밖의 본문 링크는 reference다. hard/soft 간선은 선수 → 후속, reference는 참조 노트 → 참조하는 노트 방향이다. soft는 명시된 권장 관계이며 hard의 추이 폐쇄와 혼동하지 않는다. 필드명과 절·표지·학교급 접두어는 config/fields.json에서 변경한다.

## 정확성 정책
경로 → 현재 폴더 상대 경로 → 유일한 파일명/제목/별칭으로 링크를 해석한다. 동명이인과 여러 별칭 후보는 임의 선택하지 않고 ambiguity로 보고한다. 존재하지 않는 링크는 간선으로 생성하지 않는다. hard SCC·자기 참조는 원형을 보존한다. 순환 노드, 누락된 직접 선수, 그 후속 노드는 depth=null과 원인 상태를 가진다. 나머지는 Kahn 위상 정렬로 1+max(선수 depth)를 계산한다. 필터는 계산 결과를 재사용한다.

## 모듈 구조
- src/parser: YAML/Markdown 파싱, 링크 추출 및 해석
- src/graph: 그래프 조립, 진단, 필터
- src/algorithms: SCC, 위상 정렬, 최장 선수 경로
- src/types: 서버/클라이언트 데이터 계약
- src/visualization: 2D Canvas / 3D Three.js 계층 그래프
- src/components: 검색, 필터, 미리보기, 진단
- server: 읽기 전용 Vault Reader 및 localhost HTTP API, Vite 미들웨어
- config: 공개 필드 매핑 / 비공개 로컬 경로
- tests, fixtures: 공개 가능한 가상 데이터만 사용
- scripts: 조사, 성능 측정, 원본 해시 검증
- local (Git 제외): 경로 설정, 해시, 실제 조사 결과, 테스트 산출물

## 스택
React + TypeScript + Vite, Node.js HTTP 서버, YAML 파서, react-force-graph-2d/3d(Three.js 및 d3-force-3d), react-markdown + remark-math + rehype-katex, Vitest + Playwright. 설치 시 실제 npm 메타데이터로 호환성을 확인하고 모든 직접 의존성은 정확한 버전과 lockfile로 고정한다. 개발/실행 모두 localhost에만 바인딩한다. 핵심 실행 시 외부 API·CDN·AI 서비스를 사용하지 않는다.

호환성 근거: [Vite Node 요구 사항](https://vite.dev/guide/), [2D/3D force graph 공통 API](https://vasturiano.github.io/react-force-graph/). Y축은 3D에서 양의 depth, Canvas 2D에서는 화면 좌표 반전으로 -depth를 사용한다. 미확정 계층은 별도 경고 띠에 배치한다.

## 검증 및 커밋
Phase 0: 조사 결과·스키마·계획, Git 초기화 후 독립 커밋. Phase 1: 요청된 경계 사례를 자동 테스트하고 실제 노드/간선·오류·시간을 비공개 파일에 기록, 독립 커밋. Phase 2: 타입 검사·프로덕션 빌드·실제 Vault API 및 브라우저 동작 검증, 해시 재비교, 사용 설명서와 독립 커밋. GitHub 생성 도구/CLI 권한이 없으면 로컬 Git까지만 수행하고 private 생성 명령을 안내한다.
