# 프로젝트 작업 지침

- 사용자 지정 원격은 https://github.com/zzsnorlaxzz/Cosmos 이다. 이후 수정 요청은 로컬 검증에 그치지 말고 GitHub 파일·커밋·배포까지 반영한다. 원격의 최신 상태를 먼저 읽고 기존 커밋을 보존한다. 강제 푸시는 하지 않는다.
- 공개 사이트는 https://zzsnorlaxzz.github.io/Cosmos/ 이며 main 루트에서 정적 HTML을 제공한다.
- 원본 Obsidian Vault는 읽기 전용이다. Public Cosmos에는 원본 파일, 실제 그래프/해시/화면 캡처, 로컬 경로 설정을 업로드하지 않는다. 사용자는 별도 Private 저장소에서 원문을 관리하는 방향을 선택했다. 현재는 docs/private-vault-plan.md의 설계 단계이며 실제 이관은 수행하지 않았다. 원문과 그로부터 생성된 그래프를 공개 사이트로 자동 복사하지 않는다.
- HTML 원본은 app.html이다. 루트 index.html, favicon.svg, site/assets/, .pages-manifest.json, .nojekyll은 `npm run publish:pages`가 만드는 공개 배포 산출물이다. UI를 수정한 뒤 이를 함께 갱신한다. 생성된 JS/CSS를 직접 편집하지 않는다.
- `npm test`, 타입/빌드, 변경과 관련된 브라우저 테스트를 실행한다. Pages 회귀는 `npm run test:pages`, 로컬 서버 회귀는 `npm run test:e2e`다. 필요하면 설치된 Chrome을 `PLAYWRIGHT_CHANNEL=chrome`으로 사용한다.
- Pages 반영 후 실제 URL에서 자원 404·JavaScript 오류·모바일 화면을 확인한다. 테스트 통과와 배포 확인은 구분해서 보고한다.
- 사용자에게 무엇을 고쳤고 어떻게 쓰는지 쉬운 한국어로 설명한다. 검증하지 않은 실제 기기 동작이나 미구현 기능을 완료했다고 말하지 않는다.
