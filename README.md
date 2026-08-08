<img src="build/icon.png" width="96" alt="Develop Desktop 아이콘" />

# Develop Desktop

**여러 프로젝트에서 Claude Code 를 동시에 돌리는 데스크톱 클라이언트.**

터미널 창을 프로젝트마다 열어 두고 어느 창이 어느 폴더였는지 헷갈리는 일을 없애려고 만들었습니다.
프로젝트를 탭으로 열면 각 탭에 독립된 CLI 세션이 살아 있고, 옆에는 그 프로젝트의 파일 트리와
git 변경 목록이 함께 붙습니다. 탭을 옮겨도 세션은 끊기지 않습니다.

![메인 화면](docs/screenshots/main.png)

---

## 무엇을 해결하나

| 터미널만 쓸 때 | Develop Desktop |
|---|---|
| 창 5개 중 어디가 어느 프로젝트인지 모른다 | 프로젝트 탭에 이름·CLI 종류가 붙는다 |
| 다른 창에서 작업이 끝난 걸 모른다 | 안 보는 탭이 일하는 중이면 점이 깜빡이고, 끝나면 알림이 온다 |
| 파일을 보려면 편집기를 따로 켠다 | 사이드바 트리에서 바로 열고 고친다 (자동 저장) |
| 무엇을 고쳤는지 `git status` 를 친다 | 트리 줄에 `M`·`A`·`?` 가 붙고, 소스 관리 패널이 변경량을 막대로 보여준다 |
| 같은 지시를 프로젝트마다 다시 친다 | 「여러 프로젝트에 보내기」로 한 번에 보낸다 |
| 경로를 손으로 옮겨 적는다 | 파일을 창에 끌어다 놓으면 프롬프트에 경로가 꽂힌다 |

---

## 주요 기능

### 프로젝트를 탭으로

- 프로젝트마다 **독립된 CLI 세션**(pty). 탭을 옮겨도 죽지 않습니다.
- Claude Code · opencode · codex 중 무엇으로 열지 프로젝트마다 고릅니다 — 탭의 색 배지가 알려줍니다.
- 안 보는 탭이 작업 중이면 이름 옆 점이 숨 쉬듯 깜빡이고, 끝나면 데스크톱 알림이 옵니다.
- `⌘1`~`⌘9` · `⌘←→` 로 이동.

### 사이드바 — 프로젝트 / 소스 관리 / 채팅이력

- **프로젝트**: 펼친 폴더만 읽는 지연 트리. 우클릭으로 만들기·이름 변경·휴지통.
  파일 줄에는 git 상태 글자(`M A D R ? !`)가, 접힌 폴더에는 안에 변경이 있다는 점이 붙습니다.
- **소스 관리**: 바뀐 파일 목록과 추가/삭제 줄 수 막대. 누르면 본문에 diff 탭으로 열립니다.
- **채팅이력**: Claude Code 의 지난 대화 목록. 고르면 그 대화로 이어서 세션을 띄웁니다.

### 본문 — 터미널과 파일 탭

- CLI 화면이 기본 탭이고, 연 파일이 옆에 붙습니다.
- CodeMirror 편집기 + 자동 저장(타이핑이 멈추면). 저장 사이 파일이 바뀌었으면 덮어쓰지 않고 알립니다.
- 탭 우클릭 → 닫기 / 나머지 모두 / 왼쪽 모두 / 오른쪽 모두.
- 탭이 넘치면 양 끝 화살표로 밀고, 활성 탭은 알아서 따라옵니다.
- PDF·이미지·오피스 파일은 OS 기본 앱으로, 압축 파일은 Finder 에서 위치만 보여줍니다.

### 찾기

- `⌘P` 빠른 열기 (퍼지 매칭), `⌘⇧F` 내용 검색.

### 여러 프로젝트에 보내기

`⌘⇧Enter`. 열린 프로젝트를 골라 같은 지시를 한 번에 보냅니다.

### 마우스 제스처

본문에서 우클릭 드래그 — `ㄴ` 모양은 탭 닫기, `←`·`→` 는 탭 순환. 궤적이 화면에 그려집니다.

### UI 테마 8종

다크 · 페이퍼 화이트 · 웜 아이보리 · 드라큘라 · 그라파이트 · 노르드 · 슬레이트 · 솔라라이즈드.
고른 색은 다음 실행에도 남고, **터미널 배경까지 함께** 따라갑니다.

### 업데이트 알림

실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 새 버전이 있으면 알리고, 누르면
이 기계에 맞는 설치 파일을 받습니다. **알리는 데까지만 합니다** — 서명 없는 앱을
스스로 갈아 끼우면 무엇이 도는지 아무도 모르게 됩니다. 설정에서 끌 수 있습니다.

![설정과 테마](docs/screenshots/settings.png)

### 런처

첫 화면이자 `+` 로 프로젝트를 더할 때 거치는 화면. 즐겨찾기와 최근을 나눠 보여주고,
목록이 길어지면 이름·경로로 거릅니다.

![런처](docs/screenshots/launcher.png)

---

## 단축키

| 키 | 하는 일 |
|---|---|
| `⌘1`…`⌘9` | 그 자리의 프로젝트로 |
| `⌘←` / `⌘→` | 이전 / 다음 프로젝트 |
| `⌃Tab` / `⌃⇧Tab` | 이전 / 다음 본문 탭 |
| `⌘P` | 파일 빠른 열기 |
| `⌘⇧F` | 내용 검색 |
| `⌘⇧Enter` | 여러 프로젝트에 보내기 |
| `⌘,` | 설정 |

---

## 설치

**macOS** (Apple Silicon · Intel 자동 판별)

```bash
curl -fsSL https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.sh | bash
```

**Windows** (x64)

```powershell
irm https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.ps1 | iex
```

또는 [릴리스 페이지](https://github.com/kim-taehan/develop-desktop/releases/latest)에서 직접 받습니다.

여는 프로젝트에 해당 CLI(`claude` 등)가 설치돼 있어야 합니다.

### 서명하지 않았습니다

인증서 없이 배포하므로 OS 가 한 번씩 막습니다. 설치 스크립트는 그 자리를 지나갑니다.

- **macOS** — 브라우저로 받은 zip 은 "손상되었기 때문에 열 수 없습니다" 가 뜹니다.
  파일이 깨진 게 아니라 Gatekeeper 의 quarantine 표식 때문입니다:

  ```bash
  xattr -dr com.apple.quarantine "/Applications/Develop Desktop.app"
  ```

- **Windows** — SmartScreen 이 「Windows의 PC 보호」를 띄웁니다.
  **추가 정보 → 실행** 을 누르면 지나갑니다.

앱 안의 업데이트 알림은 이 안내를 함께 보여줍니다.

---

## 개발

```bash
npm install
npm run dev         # vite + electron
npm run typecheck   # tsc (렌더러 + 메인)
npm test            # vitest
npm run build       # 타입체크 → 렌더러 → 메인
```

`npm run rebuild`(electron-rebuild)는 **평소에 필요 없습니다.** node-pty 1.1.0 은
N-API 라 Electron ABI 에 묶이지 않고, 네 아키텍처의 prebuild 를 이미 담고 있습니다.
오히려 그 산출물(`node_modules/node-pty/build/Release`)이 남아 있으면 node-pty 의
로더가 prebuild 보다 먼저 집어서 **다른 아키텍처용 패키지가 조용히 깨집니다** —
그래서 패키징 직전에 `scripts/before-pack.mjs` 가 지웁니다.

### 배포

버전은 사람이 정하고, `main` 이 트리거입니다.

1. `dev` 에서 `package.json` 의 `version` 을 올리고 `CHANGELOG.md` 에 `## [x.y.z]` 절을 씁니다.
2. `main` 으로 PR → 머지.
3. `release.yml` 이 그 버전이 아직 릴리스되지 않았을 때만 굽습니다
   (버전 그대로면 10초 만에 건너뜁니다). mac zip 둘 · win 설치기 하나를 만들어
   릴리스 하나로 올리고, 본문은 CHANGELOG 의 그 절을 씁니다.

로컬에서 만들어 보려면:

```bash
npm run dist:mac    # release/DevelopDesktop-mac-{arm64,x64}.zip
npm run dist:win    # (Windows 에서) release/DevelopDesktop-Setup-x64.exe
```

### 구조

```
electron/          메인 프로세스
  pty/             프로젝트별 터미널, 작업 중 판정
  files/           트리·읽기/쓰기·검색·휴지통·외부 앱으로 열기
  git/             상태·diff
  history/         Claude Code 대화 목록 읽기
  projects/        열린 프로젝트 레지스트리와 저장
  update/          새 버전 확인 (Releases API · 4시간마다)
  ipc/             렌더러 ↔ 메인 채널 등록
src/               렌더러 (React 19)
  components/      화면
  state/           훅과 순수 로직
  styles/app.css   테마 팔레트 포함 — 색은 여기서만 정한다
shared/            양쪽이 함께 쓰는 타입 (IPC·git·프로젝트·업데이트)
build/             앱 아이콘 (svg 원본 · icns · ico · png)
scripts/           개발 실행기 · 패키징 훅 · 아이콘 생성
```

### 아이콘

꺾쇠와 커서 둘뿐이라 16px 까지 줄여도 형태가 남습니다. 원본이 **둘**인 이유는
플랫폼마다 여백 규칙이 다르기 때문입니다:

- `build/icon.svg` → macOS. 마크를 824 격자에 넣고 둘레 100 을 비웁니다 (규격 요구).
- `build/icon-win.svg` → Windows. 그 여백이 없어야 작업표시줄에서 이웃보다 작아 보이지 않습니다.

한쪽을 고치면 다른 쪽도 같이 고쳐야 합니다. 다시 뽑을 때:

```bash
node scripts/make-ico.mjs                       # icon-win.svg → build/icon.ico
qlmanage -t -s 1024 -o build build/icon.svg     # svg → png (icns 는 sips + iconutil)
```

설계 판단은 각 파일 맨 위 주석에 그 자리에서 적어 두었습니다 — 왜 그렇게 했는지가
코드에서 안 보이는 것들입니다.

### 기술 스택

Electron 33 · React 19 · TypeScript 5 · Vite 6 · Vitest 2 · xterm.js · CodeMirror 6 · node-pty
