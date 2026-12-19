# Cosmos of Learning — Graph Explorer

Obsidian 수학 개념의 **직접 선수 관계**를 바탕으로 계층을 계산하고 탐색하는 Windows 로컬 웹 앱. Phase 0–2 MVP다. Vault 원본은 읽기 전용이며 원격 서비스나 AI API 없이 실행한다.

## 휴대폰·웹에서 바로 보기

**[Cosmos 웹 앱 열기](https://zzsnorlaxzz.github.io/Cosmos/)**

별도 설치 없이 링크를 열면 가상 예제 7개로 시작한다. 실제 Vault 내용은 공개되어 있지 않다. 처음에는 밝은 화면에서 2D 자유 배치가 열립니다. 배치 메뉴에서 계층 배치로 바꾸거나 3D로 전환할 수 있습니다. 개념을 선택한 뒤 **주변 그래프**를 누르면 연결된 개념을 1~3단계 범위에서 탐색할 수 있습니다.

**GitHub에서 내 노트 보기:** [비공개 노트 목록과 계층 그래프](https://github.com/zzsnorlaxzz/Cosmos_Private/blob/main/graphs/README.md)는 권한이 있는 계정으로 로그인하면 PC·휴대폰에서 열 수 있다. Cosmos의 **내 노트 → GitHub에서 내 노트 보기**를 누르면 GitHub 로그인 화면을 거쳐 비공개 노트로 이동한다.

**학년별 계층:** 실제 노트를 열면 **학년 → 선수 단계** 배치가 기본이다. 먼저 학년이 낮은 순으로 배치하고, 같은 학년에서는 필수 선수가 없는 개념부터 단계를 올린다. 학년 범위 표기는 독립 구간으로 두며 시작 학년과 끝 학년 순으로 배치한다. 다른 학년 연결은 화살표로 유지한다.

**표·목록 보기:** 개념 보기 메뉴에서 그래프·표·목록을 선택한다. 표에는 노트의 YAML 속성이 열로 표시되고, 표와 목록은 기초 계층부터 정렬된다. 개념을 선택하면 속성, 수식이 포함된 본문, 선수·후속 관계가 열린다.

**내 노트 보기:** 화면의 `내 노트` → `파일 선택`에서 Markdown 파일 또는 Cosmos JSON을 고른다. 파일은 브라우저 메모리에서만 읽고 서버에 업로드하지 않는다. 새로고침하면 예제로 돌아가므로 필요할 때 파일을 다시 선택한다. 최대 2,000개·20MB. 폴더 선택은 지원 브라우저에서 사용할 수 있다.

PC의 191개 노트를 휴대폰에서 보려면, 아래 로컬 앱에서 `내 노트` → `내 노트 묶음 내려받기`로 JSON을 저장한다. 파일을 휴대폰으로 옮긴 뒤 웹 앱에서 선택한다. 이 JSON에는 본문이 포함되므로 개인 파일로 보관하며 GitHub에는 올리지 않는다.

**작업 폴더에서 Markdown 편집.** 데스크톱 Chrome 또는 Edge에서 **내 노트 → 작업 폴더 열기**를 선택하고, 편집용 폴더에 읽기·쓰기 권한을 허용합니다. 원본 Vault와 별도의 빈 폴더에서 시작할 수 있습니다. **개념 추가**로 새 파일을 만들거나, 노드를 선택하고 **개념 편집**을 누릅니다. 설명에 수식을 넣으려면 **수식** 버튼이나 Ctrl+Shift+E로 LaTeX를 입력하세요. 삽입한 수식은 설명 칸에서 바로 보이며, 눌러서 수정할 수 있습니다. 작업 폴더를 열 수 없는 브라우저에서는 파일 선택으로 노트를 읽고, 수정한 노트를 Markdown으로 내려받을 수 있습니다. **폴더에 저장**(Ctrl+S 또는 Cmd+S)을 누르면 폴더의 `.md` 파일과 그래프에 반영됩니다. `[[`를 입력하면 기존 노트를 경로와 함께 검색할 수 있습니다. 편집 중 다른 앱에서 같은 파일을 바꾸면 Cosmos가 저장을 멈추고 입력 내용을 유지합니다. 브라우저를 다시 열면 작업 폴더를 다시 선택하세요.

**개념 연결.** 작성 패널의 **개념 연결**에서 필수 선수·권장 선수·일반 참조를 고른 뒤 제목을 검색하거나 **그래프에서 선택**을 눌러 노드를 고릅니다. 개념 상세의 **계층 수정**을 누르면 연결 편집기로 바로 이동합니다. 기존 Obsidian 선수 목록에서 표준 형식의 단일 Wikilink 항목은 필수↔권장으로 바꾸거나 삭제할 수 있습니다. 기타 형식은 원문 보기에서 편집합니다. 저장하면 Markdown과 그래프가 갱신되며, 필수 선수 관계를 기준으로 계층을 다시 계산합니다.

## GitHub Pages를 고친 내용

| 고친 부분 | 쉽게 말하면 |
|---|---|
| 배포용 index.html + site/assets | 개발용 TSX 대신 브라우저가 실행하는 HTML·JS·CSS를 배포 |
| /Cosmos/ 경로 | 스크립트·수식 폰트를 올바른 주소에서 불러오기 |
| 브라우저 안의 파서/분석 엔진 | GitHub에 Node 서버가 없어도 내 파일로 그래프 계산 |
| 내 노트 창 | 파일 선택·폴더 선택·기기 간 이동용 JSON 저장 |
| 모바일 화면 | 2D 기본 화면, 검색·필터 버튼, 접히는 노드 정보 |

`app.html`이 HTML 소스다. 루트 `index.html`과 `site/`는 생성된 공개 배포 파일이므로 직접 수정하지 않는다. 이후 수정도 GitHub 저장소와 실제 공개 페이지에 반영한다.

```powershell
npm ci
npm test
npm run publish:pages
# 브라우저 검증 (설치된 Chrome 사용 시)
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run test:pages
```

소스 변경과 함께 `index.html`, `favicon.svg`, `site/`, `.pages-manifest.json`, `.nojekyll`을 커밋한다. 현재 main 루트 게시 설정을 유지하며, GitHub Pages가 커밋을 배포한다. 배포할 때 직전 버전의 정적 자원도 한 번 더 보관해 이전 HTML을 읽은 탭에서 로딩을 마칠 수 있게 한다. 별도 서버·유료 호스팅은 필요 없다. 공개 빌드 과정은 Vault나 로컬 설정을 읽지 않는다.

## 실행 (Windows PowerShell)

Node.js **22.12 이상**(개발 검증: 26.11.1)이 필요하다. 이 README가 있는 프로젝트 폴더에서 실행한다.

새 환경에서는 먼저 저장소를 내려받는다.

```powershell
git clone https://github.com/zzsnorlaxzz/Cosmos.git
Set-Location Cosmos
```

```powershell
npm ci
if (!(Test-Path config/local.json)) { Copy-Item config/local.example.json config/local.json }
notepad config/local.json
```

`vaultPath`에 노드 폴더의 절대 경로를 적는다. JSON에는 `D:/Obsidian/MyVault/Nodes`처럼 `/`를 쓰거나 `\\`로 역슬래시를 이스케이프한다. 현재 작업 환경의 경로 설정은 이미 로컬에 생성되어 있다.

```powershell
npm run dev
```

브라우저에서 [http://127.0.0.1:4317](http://127.0.0.1:4317)을 연다. 종료는 터미널에서 **Ctrl+C**. 4317 포트가 사용 중이면 기존 인스턴스를 종료하거나 `config/local.json`의 `port`를 변경한다.

배포용 빌드를 로컬에서 실행하려면:

```powershell
npm run build
npm start
```

두 방식 모두 `127.0.0.1`에만 바인딩한다. 로컬 Vault 자동 연결에는 `npm start`를 사용한다. Pages 게시본을 미리 보려면 `npm run publish:pages` 뒤 `node scripts/serve-pages.mjs`로 [http://127.0.0.1:4318/Cosmos/](http://127.0.0.1:4318/Cosmos/)을 연다. 최초 패키지 설치에는 네트워크가 필요하며, 이후 로컬 앱 실행에는 외부 네트워크가 필요하지 않다. npm 설치 정책에 따라 esbuild 설치 스크립트 경고가 보일 수 있다. 현재 검증 환경에서는 선택적 플랫폼 바이너리로 정상 빌드됐다.

## MVP 기능

- 설정 가능한 YAML/본문 파서, 재귀 읽기, 상대 경로 ID 및 한국어·별칭·동명이인 처리
- hard / soft / reference 관계와 근거 보존. hard 간선만으로 depth·위상 순서·최장 선수 경로 계산
- 순환/SCC·자기참조·누락·모호한 링크·중복·고립·연결 집단·필수 메타데이터 진단
- 3D / 2D 계층 그래프, 방향 화살표, 범주 색상, hard 실선 / soft 점선
- 검색·학교급·학년군·범주·depth·관계 유형·경고 필터, 선택과 전역 계층 유지
- 노드 정보·Markdown/KaTeX 미리보기·관계 이동·Obsidian URI
- 진단 패널, 수동 Vault 새로고침, 계층 간격/라벨 로컬 저장, 전체 보기·물리 정지/재실행

순환이나 누락 때문에 depth를 확정할 수 없는 노드는 `null`로 유지하고 경고 색상과 별도 하단 띠로 배치한다. 연결 수는 중요도로 취급하지 않으며 MVP에서 모든 노드 크기는 동일하다. 자동 중요도는 미산출 상태다.

**후속 범위:** Phase 3 중요도·전체 물리 슬라이더·탄성 계층, Phase 4 자유/선택 중심 모드·학습 경로 UI·진단 내보내기·분포 대시보드, Phase 5 파일 감시·증분 갱신·대규모 최적화. 구현된 최장 선수 경로 데이터는 API에서 제공하고, 강조 탐색 UI는 후속 범위다.

## 테스트와 데이터 검증

```powershell
npm test
npm run build
npm run analyze
```

`analyze`의 실제 데이터 결과는 `local/analysis.json`, `local/diagnostics.json`에만 저장한다. 원본 내용은 기록/추적하지 않는다. 실제 파일 해시 검증은 조사 전후의 동일 파일 집합과 SHA-256을 비교한다.

```powershell
# 새 환경에서 조사 시작 전에 최초 한 번만 실행. 기존 기준값이 있으면 덮어쓰지 않는다.
npm run verify:vault -- --baseline
# 앱 실행·분석·검증 후 비교
npm run verify:vault
```

브라우저 통합 테스트는 위 서버가 실행된 상태에서 별도 PowerShell 창으로 실행한다. 기본 테스트 포트는 4317이다.

```powershell
npx playwright install chromium
npm run test:e2e
```

이미 설치된 Chrome을 사용하려면 브라우저 다운로드 대신:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run test:e2e
```

테스트는 가상 fixture만 코드에 포함한다. 실제 Vault 테스트는 로컬 API의 데이터를 동적으로 읽는다. 실제 화면 캡처·trace·결과는 Git 제외 폴더에 저장한다. `config/local.json`이 없는 자동 CI 환경에서는 단위 테스트와 빌드는 실행 가능하며, 실제 Vault E2E는 별도 로컬 설정과 서버가 필요하다.

## GitHub 저장소

저장소: [zzsnorlaxzz/Cosmos](https://github.com/zzsnorlaxzz/Cosmos). 사용자가 지정한 기존 **Public** 저장소에 Phase 0–2 MVP 소스·테스트·문서를 업로드했다. 기존 초기 커밋을 보존하며, 개발 중 생성한 Phase별 커밋은 독립 로컬 저장소에도 유지한다.

`.gitignore`는 `config/local.json`, `local/`, `*.local.json`, `.env*`, `dist/`, `node_modules/`, 테스트 산출물을 제외한다. 원본 Vault는 프로젝트 밖에서 읽고 Git으로 복사하지 않는다. 실제 노드·본문·파일별 그래프 데이터·절대 경로는 커밋하지 않는다.

## 문서

- [Vault 조사](docs/vault-analysis.md)
- [스키마 / 아키텍처 / 구현 계획](docs/implementation-plan.md)
- [단계별 개발 기록](docs/progress.md)
- [사용 설명](docs/user-manual.md)
- [검증 결과](docs/validation.md)

기술 스택의 정확한 버전은 `package.json`과 `package-lock.json`에 고정되어 있다. [Vite의 Node 요구 사항](https://vite.dev/guide/)과 [Force Graph의 2D/3D API](https://vasturiano.github.io/react-force-graph/)를 검토했고, 설치된 타입과 실제 빌드로 호환성을 확인했다.
