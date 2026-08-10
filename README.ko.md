<div align="center">
  <img src="build/icon.png" width="96" alt="Develop Desktop" />

  # Develop Desktop

  **여러 프로젝트에서 Claude Code 를 동시에 돌리는 데스크톱 클라이언트**

  프로젝트를 탭으로 열면 각 탭에 독립된 CLI 세션이 살아 있고,<br />
  옆에는 그 프로젝트의 파일 트리와 git 변경 목록이 함께 붙습니다.

  [English](README.md) · **한국어**
</div>

---

## 설치

### macOS (Apple Silicon / Intel 공통)

```bash
curl -fsSL https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.sh | bash
```

`/Applications/Develop Desktop.app` 로 설치됩니다. 스크립트가 아키텍처(arm64/x64)를
자동 감지하고, 미서명 앱이라 Gatekeeper quarantine 을 제거합니다.

### Windows (x64)

PowerShell 에서:

```powershell
irm https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.ps1 | iex
```

> 직접 받으려면 [릴리스 페이지](https://github.com/kim-taehan/develop-desktop/releases/latest).
> 브라우저로 받은 macOS zip 은 `xattr -dr com.apple.quarantine "/Applications/Develop Desktop.app"`
> 를 한 번 실행해야 열리고, Windows 는 SmartScreen 에서 **추가 정보 → 실행** 을 눌러야 합니다.

여는 프로젝트에 해당 CLI(`claude` 등)가 설치돼 있어야 합니다.

## 화면

| 메인 | 런처 |
|------|------|
| ![main](docs/screenshots/main.png) | ![launcher](docs/screenshots/launcher.png) |

## 주요 기능

- **프로젝트 탭** — 프로젝트마다 독립된 pty 세션. 탭을 옮겨도 안 죽습니다.
  Claude Code · opencode · codex 중 골라 열고, 탭의 색 배지가 무엇인지 알려줍니다
- **작업 중 표시** — 안 보는 탭이 일하는 중이면 점이 깜빡이고, 끝나면 데스크톱 알림
- **파일 트리** — 펼친 폴더만 읽는 지연 트리. 우클릭으로 만들기·이름 변경·휴지통.
  줄마다 git 상태 글자(`M A D R ? !`), 접힌 폴더에는 안에 변경이 있다는 점
- **소스 관리** — 바뀐 파일과 추가/삭제 줄 수 막대. 누르면 diff 탭으로
- **채팅이력** — Claude Code 의 지난 대화를 골라 이어서 띄우기
- **편집기** — CodeMirror + 자동 저장. 그 사이 파일이 바뀌었으면 덮어쓰지 않고 알립니다
- **탭 다루기** — 우클릭 메뉴(닫기/나머지/왼쪽/오른쪽), 넘치면 양 끝 화살표
- **찾기** — `⌘P` 빠른 열기(퍼지), `⌘⇧F` 내용 검색
- **여러 프로젝트에 보내기** — `⌘⇧Enter`. 같은 지시를 한 번에
- **마우스 제스처** — 본문에서 우클릭 드래그. `ㄴ` 탭 닫기, `←`·`→` 탭 순환
- **UI 테마 8종** — 다크 · 페이퍼 화이트 · 웜 아이보리 · 드라큘라 · 그라파이트 ·
  노르드 · 슬레이트 · 솔라라이즈드. **터미널 배경까지** 따라갑니다
- **끌어다 놓기** — 창 어디에 파일을 놓거나 붙여넣으면 프롬프트에 경로가 꽂힙니다
- **바깥 앱으로 열기** — PDF·이미지는 OS 기본 앱, 압축 파일은 파일 관리자에서 위치만

### 단축키

| 키 | 하는 일 |
|---|---|
| `⌘1`…`⌘9` · `⌘←→` | 프로젝트 이동 |
| `⌃Tab` / `⌃⇧Tab` | 본문 탭 이동 |
| `⌘P` / `⌘⇧F` | 파일 빠른 열기 / 내용 검색 |
| `⌘F` | 터미널 안에서 찾기 |
| `⌘B` | 사이드바 접기 |
| `⌘⇧Enter` | 여러 프로젝트에 보내기 |
| `⌘,` | 설정 |

### 업데이트

설치된 앱은 시작할 때와 4시간마다 GitHub 릴리스를 확인해, 새 버전이 있으면 **알리고
누르면 이 기계에 맞는 설치 파일을 받습니다**. 설정에서 「지금 확인」과 끄기도 됩니다.
(미서명 앱이라 무음 자동 설치는 하지 않습니다 — 스스로 갈아 끼우면 무엇이 도는지
아무도 모르게 됩니다.)

배포자는 `package.json` 의 version 을 올리고 CHANGELOG 절을 쓴 뒤 **main 에 머지**하면
CI 가 mac·win 을 빌드해 릴리스합니다 (`.github/workflows/release.yml` — 해당 버전이
미발행일 때만).

## 기술 스택

TypeScript · Electron 33 · React 19 · Vite 6 · Vitest ·
xterm.js · node-pty · CodeMirror 6 · electron-builder

## 실행 방법 (개발)

```bash
npm install
npm run dev         # vite + electron
```

기타 스크립트:

```bash
npm run typecheck   # 타입 검사 (렌더러 + 메인)
npm test            # vitest
npm run build       # 타입체크 → 렌더러 → 메인
npm run dist:mac    # release/DevelopDesktop-mac-{arm64,x64}.zip
npm run dist:win    # (Windows 에서) release/DevelopDesktop-Setup-x64.exe
```

> `npm run rebuild`(electron-rebuild)는 **평소에 필요 없습니다.** node-pty 1.1.0 은
> N-API 라 Electron ABI 에 안 묶이고 네 아키텍처의 prebuild 를 이미 담고 있습니다.
> 오히려 그 산출물이 남아 있으면 로더가 prebuild 보다 먼저 집어 **다른 아키텍처용
> 패키지가 조용히 깨집니다** — 그래서 `scripts/before-pack.mjs` 가 지웁니다.

## 프로젝트 구조

```
electron/       Electron 메인 프로세스
  pty/            프로젝트별 터미널 · 작업 중 판정
  files/          트리 · 읽기/쓰기 · 검색 · 휴지통 · 바깥 앱으로 열기
  git/            상태 · diff
  history/        Claude Code 대화 목록 읽기
  projects/       열린 프로젝트 레지스트리와 저장
  update/         새 버전 확인 (Releases API)
  ipc/            렌더러 ↔ 메인 채널 등록
src/            렌더러 (React)
  components/     화면
  state/          훅과 순수 로직
  styles/         테마 팔레트 — 색은 여기서만 정한다
shared/         메인·렌더러 공용 타입 (IPC · git · 프로젝트 · 업데이트)
build/          앱 아이콘 (macOS 판과 Windows 판 svg 원본이 따로 있습니다)
```

설계 판단은 각 파일 맨 위 주석에 그 자리에 적어 두었습니다 — 왜 그렇게 했는지가
코드만 봐서는 안 보이는 것들입니다.
