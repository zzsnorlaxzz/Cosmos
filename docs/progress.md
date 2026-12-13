# 개발 기록

## Phase 0 — 조사 및 설계
구현: 191개 노트의 read-only 구조 조사, 필드 매핑, 데이터 계약, 단계 계획, 원본 해시 기준값, 프로젝트·의존성 lockfile 및 로컬 Git 초기화.

파일: docs/vault-analysis.md, docs/implementation-plan.md, config/fields.json, config/local.example.json, scripts/survey.py, package.json, package-lock.json, .gitignore. 비공개 config/local.json, local/*는 Git 제외.

결정: 본문 선수 절 표지를 이용하며 연계 절은 reference로 보존. 상대 경로 ID, 모호한 링크 연결 금지, hard 전용 계층, 미확정 depth=null. 원격 GitHub 생성 도구와 gh CLI가 없어 로컬 저장소로 진행한다.

검증: 전 파일 191개의 YAML 분석 완료. 235 hard / 97 soft / 72 reference. 노드별 민감 결과는 local/에만 기록. 설치 환경 Node 26.11.1에서 고정 버전 의존성 설치 완료. d3-force-3d 전용 DefinitelyTyped 패키지가 없어 향후 사용 시 필요한 최소 타입 선언을 로컬에서 관리한다.

미해결: Phase 1 알고리즘 자동 테스트, Phase 2 렌더링 검증 및 최종 해시 비교. 중요도·고급 물리·학습 경로 UI·증분 감시는 후속 Phase 범위.

## Phase 1 — 그래프 데이터 엔진
구현: YAML 파서, 본문/설정 필드 관계 추출, 경로·제목·별칭 링크 해석, 읽기 전용 재귀 Reader, 방향성 그래프 조립, 반복형 SCC, 위상 정렬, hard 최장 선수 경로 및 depth, 순환/자기참조/누락/모호함/중복/고립/분리 집단/필수 메타데이터 진단, 전역 계층을 유지하는 필터.

파일: src/parser/markdown.ts, src/graph/{builder,filter}.ts, src/algorithms/hierarchy.ts, src/types/index.ts, server/{config,reader}.ts, scripts/{analyze,verify-vault}.ts, tests/engine.test.ts, fixtures/README.md, tsconfig.json, vitest.config.ts.

검증: Vitest **26/26 통과**, TypeScript 검사 통과. 단일·직선·다중 선수·다이아몬드·순환·자기참조·고립·누락·동명이인·한국어·잘못된 YAML·hard/soft 혼합·학년 없음·LaTeX·필터 후 depth 보존·읽기 해시 불변 포함. 실제 데이터는 191개 모두 확정, 최대 depth 10, 순환/누락 없음, 성취기준 빈 배열 경고 3개다.

결정: 계산할 수 없는 depth와 미구현 자동 중요도는 null. 순환의 후속도 확정하지 않으며 정상 부분만 위상 순서로 계산한다. 중복 간선은 진단 후 표시용 1개로 병합하고 원본을 수정하지 않는다. Reader는 숨김 디렉터리와 심볼릭 링크를 따라가지 않는다.

미해결/다음: 실제 브라우저에서 2D/3D·검색·필터·선택·KaTeX·진단·수동 새로고침 검증. 감시/증분 갱신과 중요도는 아직 미구현이다.

## Phase 2 — 실제 Vault 시각화 MVP
구현: localhost 전용 HTTP API와 Vite 개발/정적 프로덕션 서버, 지연 로딩 React 3D/2D 계층 그래프, 범주 색상·화살표·soft 점선·선택 외곽선, 검색·필터·전역 depth 보존, 노드 요약/원문·KaTeX·관계 탐색·Obsidian URI, 진단 패널, 수동 새로고침, 계층 간격/라벨 localStorage, 전체 보기·물리 정지/재실행, WebGL 실패 시 2D 복구.

파일: server/index.ts, src/App.tsx, src/main.tsx, src/styles.css, src/hooks/useGraph.ts, src/components/{NotePreview,GraphBoundary}.tsx, src/visualization/GraphView.tsx, index.html, public/favicon.svg, vite.config.ts, playwright.config.ts, tests/e2e/explorer.spec.ts, README.md, docs/{user-manual,validation}.md. 파서에 HTML 주석 링크 제외를 추가하고 survey 기준값 덮어쓰기를 방지했다. KaTeX 하위 의존성 override를 적용했다.

검증: 단위/Reader **26/26**, 브라우저 E2E **4/4**, 타입 검사/프로덕션 빌드 통과. 실제 데이터 191개/404간선/최대 depth 10. SHA-256 **191개 전부 동일**. 실제 화면 캡처 육안 확인. API localhost·Host·Origin 검증, 외부 네트워크 요청 없음. 새 KaTeX 버전으로 수식 재검증, 설치 감사 0개 취약점. 상세 실행/성능/제한은 docs/validation.md 참고.

결정: 3D Y=depth×간격, 2D는 화면 좌표 반전. 미확정 노드는 경고색 및 별도 하단 위치. 미산출 중요도는 null과 동일 크기. 사용자 제공 Markdown의 raw HTML과 외부 이미지를 실행/로드하지 않는다. 실제 Obsidian 창은 자동으로 열지 않고 URI만 검증했다.

미해결: 렌더러 번들 약 1.63MB 크기 경고. gh 및 저장소 생성 도구가 없어 원격 미생성, private 생성 명령은 README에 안내했다. Phase 3–5는 후속 작업이며 완료로 표시하지 않는다. 각 Phase의 로컬 Git 커밋을 유지한다.

## 사용자 지정 GitHub 저장소 업로드
후속 요청에 따라 기존 Public 저장소 `zzsnorlaxzz/Cosmos`의 main에 MVP 소스·테스트·문서를 업로드한다. 초기 README 커밋을 부모로 유지하고 GitHub 연결 도구로 일괄 커밋한다. README의 저장소 주소와 clone 안내를 갱신했다. 원본 Vault·로컬 설정·실제 그래프/해시·화면 캡처·의존성 설치 폴더·빌드 산출물은 제외한다. 업로드 후 원격 파일 목록과 blob SHA를 로컬 공개 파일 집합과 비교한다. 실행 코드는 변경하지 않았으므로 기존 테스트 결과를 유지한다.

## GitHub Pages / 모바일 HTML 실행 수정
원인: 미빌드 `/src/main.tsx`가 루트 기준으로 요청되어 404, `/Cosmos/` base 누락, 정적 호스팅에서 `/api/graph` 미제공. PC localhost 검증과 Pages 배포 검증은 별개였다.

구현: `app.html`을 HTML 소스로 분리하고 `/Cosmos/` 전용 공개 빌드 및 게시 스크립트를 추가했다. 현재 main 루트 게시 설정을 유지하기 위해 생성된 index.html·site/assets·favicon·.nojekyll도 소스와 함께 추적한다. 원본 Vault나 생성된 실제 그래프 데이터는 여전히 제외한다. 사용자 요청에 따른 이후 GitHub 갱신 절차를 AGENTS.md에 기록했다.

서버 없이도 브라우저에서 같은 파서·SCC·depth 엔진을 실행한다. 첫 화면은 가상 예제 7개라고 명시하며 실제 교육과정 관계로 혼동하지 않게 했다. Markdown 다중 선택/폴더 선택, 필드 매핑이 포함된 JSON 묶음 읽기·저장, 로컬 Vault의 읽기 전용 묶음 내보내기를 추가했다. 가져온 파일은 메모리에만 보관하며 새로고침 때 제거한다. 모바일 2D 기본값·필터 서랍·노드 정보 패널·그래프 상단 여백을 조정했다.

검증: 단위/Reader/portable 테스트 42개, 게시 HTML의 PC·모바일 에뮬레이션 6개, 기존 로컬 브라우저 회귀 4개 통과. 타입 검사 및 로컬/Pages 빌드 통과. 파일→JSON→다시 읽기에서 계층 보존, 잘못된 파일에서 기존 그래프 유지, Pages 정상 흐름에서 API 호출/404/JS 오류 없음, 노트 전송 요청 없음. 원본 SHA-256 191개 동일. 테스트 실패 중 다운로드 임시 파일의 확장자가 사라지는 테스트 코드를 수정한 뒤 다시 검증했다.

다음/제한: 실제 배포 커밋과 GitHub Pages 배포 상태 및 공개 URL을 확인한다. iPhone 실기기 검증은 하지 않았으며 Chrome 모바일 에뮬레이션 결과다. 폴더 선택은 브라우저 지원에 따라 다르므로 JSON 묶음 방식도 제공한다. Phase 3–5의 나머지 기능은 후속 범위를 유지한다.
