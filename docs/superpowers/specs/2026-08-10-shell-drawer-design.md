# 로그용 셸 드로어 — 설계

작성일: 2026-08-10

## 왜

지금 프로젝트 창에는 CLI 터미널 하나뿐이다. `!` 로 한 줄짜리 명령은 보낼 수 있지만, **흘러가는 로그를 지켜보는 일**은 못 한다. `npm run dev` 의 출력이나 `tail -f` 를 claude 와 나란히 두고 보려면 앱 밖으로 나가야 한다.

본문 아래에 접었다 펴는 셸 칸을 둔다.

## 정해진 것

| 갈림길 | 고른 것 | 이유 |
|---|---|---|
| 배치 | **하단 드로어** | claude 를 보면서 동시에 로그가 흘러야 한다. 탭이면 화면을 떠나야 한다 |
| 셸 개수 | **프로젝트당 1개** | 로그는 그 프로젝트 경로에서 난다. 탭을 옮기면 그쪽 로그가 보여야 한다 |
| pty 식별 | **합성키 `${projectId}:${kind}`** | 채널을 두 벌로 복제하는 것보다 총 코드가 적다 |

### 고르지 않은 길

- **셸 전용 채널을 따로 파기** — 기존 코드를 안 건드리는 대신 preload·타입·메인 핸들러가 거의 같은 모양으로 한 벌 더 생긴다. 게다가 렌더러의 `Terminal.tsx` 는 셸도 써야 하므로 "나는 어느 pty 인가" 를 prop 으로 받아야 한다. 결국 합성키가 필요해지고, 채널만 두 벌로 남는다.
- **`CliKind` 에 `'shell'` 추가** — `locateCli`·`launchArgs` 는 "어느 CLI 를 띄울까" 전용이고, registry 는 프로젝트당 CLI 를 하나로 잡는다. 전제와 충돌한다.

## 아키텍처

### 메인 프로세스

`CliTerminal` 의 몸통(spawn·write·resize·dispose)은 CLI 와 무관한 바이트 운반이다. 그 부분만 내리고 위에 둘을 올린다.

```
electron/pty/session.ts    (신규)  PtySession — 지금 CliTerminal 의 몸통 그대로
electron/pty/terminal.ts   (수정)  CliTerminal extends PtySession — locateCli 로 파일만 정한다
electron/pty/shell.ts      (신규)  ShellTerminal extends PtySession — 로그인 셸을 띄운다
```

`new CliTerminal(...)` 호출부는 그대로 둔다. 메인의 Map 타입만 `Map<string, PtySession>` 으로 넓어진다.

### 셸 경로 결정

```
macOS · Linux :  $SHELL → /bin/zsh,  로그인 셸(-l)로 띄운다
Windows       :  %COMSPEC% → cmd.exe
```

처음에는 `/bin/sh` 까지 3단으로 잡았다가 뺐다. 한 단을 더 두려면 존재 확인(`existsSync`)을
끌어와야 하는데, 배포 대상이 mac·win 뿐이라 `$SHELL` 도 없고 `/bin/zsh` 도 없는 경우가
일어나지 않는다.

**로그인 셸이어야 한다.** 아니면 사용자의 프로필과 PATH 가 안 붙는다. 이 설계를 잡는 도중 실제로 `node` 가 PATH 에 없어 도구 하나가 죽었다 — 로그인 셸이 아니면 드로어에서 `npm run dev` 를 치는 순간 같은 일이 난다.

### 키와 채널

```ts
// shared/ipc/types.ts — 렌더러와 메인이 함께 쓴다
export type PtyKind = 'cli' | 'shell'

// electron/ipc/terminal.ts — 메인 안에서만 쓴다. 렌더러는 합성키를 모른다
keyOf(projectId, kind) => `${projectId}:${kind}`
```

합성키는 메인의 Map 키일 뿐이다. 렌더러는 `projectId` 와 `kind` 를 따로 넘기고, 합치는 일은 메인이 한다 — 문자열 규칙이 두 프로세스에 걸치면 한쪽만 바뀌었을 때 조용히 어긋난다.

채널 개수는 6개 그대로다. `kind` 인자만 하나 는다.

| 채널 | 바뀌는 모양 |
|---|---|
| `term:start` | `(projectId, kind, cols, rows, resumeId)` — `resumeId` 는 cli 전용, shell 이면 무시 |
| `term:input` · `term:resize` | `kind` 추가 |
| `term:data` · `term:exit` | `(projectId, kind, …)` 로 방송 |
| `term:activity` | **무변경** |

`term:activity` 만 시그니처를 그대로 둔다. 셸은 활동을 알릴 일이 없어 `'cli'` 에서만 쏘면 되고, 그러면 `App.tsx:97` 을 손댈 필요가 없다. `ActivityWatch` 와 완료 알림도 `kind === 'cli'` 안으로 들어간다.

### 호출부

`sendInput` 을 쓰는 자리 넷 중 셋은 의미상 명백히 claude 쪽이다. `'cli'` 로 못박는다.

| 위치 | 하는 일 | 바뀌는 것 |
|---|---|---|
| `App.tsx:167` | 드래그한 텍스트 넣기 | `'cli'` 명시 |
| `App.tsx:245` | 브로드캐스트 | `'cli'` 명시 |
| `ProjectPane.tsx:100` | `@경로` 멘션 | `'cli'` 명시 |
| `Terminal.tsx:122` | 키 입력 | prop 으로 받은 `kind` |

`electron/ipc/projects.ts:103` 은 지금 pty 하나만 정리한다. **두 개 다 dispose 해야 한다** — 안 그러면 닫은 프로젝트의 셸이 살아남는다.

### 렌더러

```
src/components/Terminal.tsx    (수정)  kind prop 추가. 나머지는 그대로 재사용
src/components/ShellDrawer.tsx (신규)  손잡이 + 바 + Terminal(kind='shell')
src/state/useShellDrawer.ts    (신규)  열림·높이 상태
src/components/ProjectPane.tsx (수정)  본문 아래에 드로어를 붙인다
src/state/shortcuts.ts         (수정)  drawer-focus · main-focus
```

### 단축키 — 마우스를 쓰지 않는다

처음에는 `⌃\`` 로 여닫으려 했으나 **철회했다.** `shortcuts.ts` 가 스스로 적어 둔 원칙에
어긋난다 — ⌘ 조합은 xterm 이 pty 로 보내지 않아 죽어 있는 자리지만, **⌃ 조합은 진짜로
CLI 에 간다.** 여는 키 하나를 위해 claude 에게서 키를 뺏을 이유가 없다.

| 키 | 옮기는 것 |
|---|---|
| `⌘←` `⌘→` | 프로젝트 (기존) |
| `⌘⇧←` `⌘⇧→` | 본문 탭 — `⌃Tab` 과 같은 일을 화살표로 |
| `⌘↓` | 셸 칸으로 내려간다. **접혀 있으면 펴면서 간다** |
| `⌘↑` | 본문으로 올라온다. **드로어는 열어 둔다** |

좌우는 같은 층 안에서, 상하는 층 사이다. `⌘↓` 가 열기를 겸하므로 여는 키가 따로 없다.
`⌘⇧↑↓` 는 높이 조절 몫으로 비워 두었고, 비어 있다는 것 자체를 테스트로 못박았다.

`⌘⇧→` 는 전에 프로젝트 이동으로 먹히고 있었다 — 화살표 판정이 `shiftKey` 를 안 봤다.
이제 갈라 받는다. **기존 동작이 바뀌는 유일한 지점이다.**

### 상태 저장

`localStorage` 가 아니라 `window.dev.setUiPref` 로 `ui.json` 에 남긴다. 포장한 앱은 `file://` 오리진이라 localStorage 가 디스크에 안 쓰인다 (`electron/ui/prefs.ts` 참고). 테마·언어·사이드바 폭과 같은 레인이다.

`UiPrefs` 에 `shellDrawerOpen`·`shellDrawerHeight` 두 칸이 는다 (`electron/ui/prefs.ts` 의 파서에도 함께).

**열림 상태와 높이는 앱 전체가 하나를 공유한다.** 사이드바 폭이 그렇게 돼 있고 이유가 여기에도 그대로 적용된다 — 프로젝트마다 다르면 탭을 옮길 때마다 본문 높이가 튄다.

포커스가 어디에 있는지(`'main' | 'drawer'`)도 같은 훅이 쥔다. 키로만 오가는 칸이라
"지금 어디를 보고 있는가" 가 상태로 있어야 하고, 그 값이 위아래 두 `Terminal` 의
`active` 를 가른다 — 안 그러면 내려간 뒤에도 위가 포커스를 도로 가져간다.

### 수명

드로어 자체는 `ProjectPane` 안에 있으므로 **프로젝트마다 한 벌씩 그려진다.** 열림 상태와 높이만 앱 전체가 공유한다. 그래서 드로어를 열어 둔 채 프로젝트를 옮기면 그쪽 드로어도 열린 채로 보이고, **그 순간 그 프로젝트의 셸이 처음 뜬다.**

- **lazy** — 그 프로젝트의 드로어가 처음 보일 때 셸이 뜬다. 한 번도 안 보였으면 프로세스가 없다.
- **한 번 뜨면 안 내린다** — 접어도 `pane--off` 로 숨기기만 한다. 언마운트하면 셸이 죽고 스크롤백이 날아간다. claude 터미널의 기존 원칙과 같다.
- 프로젝트를 닫으면 같이 죽는다.

## 데이터 흐름

```
⌃` / 바 클릭 → useShellDrawer.open()
  → ShellDrawer 가 <Terminal kind="shell"> 를 마운트 (처음 열 때만)
  → xterm 생성 · fit → startTerminal(projectId, 'shell', cols, rows)
  → 메인: keyOf → 기존 것 dispose → ShellTerminal 생성 → Map 저장

pty data → send('term:data', projectId, 'shell', chunk) → 렌더러 전체 방송
        → Terminal 리스너가 (id === projectId && k === kind) 로 걸러 xterm.write
xterm.onData → sendInput(projectId, 'shell', data) → Map 에서 꺼내 write
```

`term:data` 는 지금도 전체 방송이고 렌더러가 골라 쓴다. 비교 하나가 붙을 뿐이다.

### 크기 맞추기

유일하게 까다로운 자리다. 접힌 드로어는 `display:none` 이라 폭이 0 으로 잡힌다. 그 값이 pty 로 나가면 CLI 가 글자마다 줄을 바꿔 출력하고, **이미 흘러간 스크롤백은 되돌릴 수 없다.**

`Terminal.tsx` 의 `MIN_COLS = 20` 가드가 이미 이걸 막는다. 드로어에도 그대로 적용된다 — 새로 만들 것이 없다.

높이 드래그는 사이드바와 같다. 끄는 동안 화면은 실시간으로 따라가되, `ui.json` 쓰기는 `mouseup` 에서 한 번만 한다. 픽셀마다 디스크를 두들기지 않는다.

## 에러 처리

| 상황 | 처리 |
|---|---|
| 셸을 못 찾음 | `startTerminal` 이 사유 문자열 반환 → 빨간 줄로 적는다 (기존 패턴) |
| 셸이 죽음 | `[shell exited — exit N] · Press Enter to start a new session` 후 Enter 로 재기동 |
| 죽은 pty 의 뒤늦은 data·exit | 기존 `terminals.get(key) !== started` 가드가 합성키로 그대로 동작 |
| `resumeId` 가 shell 로 옴 | 무시 |
| 프로젝트 닫힘 | 두 pty 모두 dispose |

죽었을 때 문구가 지금 `'[claude exited — exit {0}] · …'` 로 박혀 있다. `kind` 로 갈라야 한다 — 셸이 죽었는데 claude 가 죽었다고 나오면 안 된다.

### i18n

새 문구는 영어 원문이 곧 키다. `shared/i18n/ko.ts`·`zh.ts` 에 번역을 같이 넣는다. 빠뜨려도 영어로는 보이지만, 세 언어를 맞춰 둔 앱이라 채운다.

## 테스트

이 저장소는 순수 판단을 별도 모듈로 빼서 테스트하고 electron IPC 접착부는 테스트하지 않는다 (`pty/args.ts`·`pty/activity.ts` 는 테스트가 있고 `ipc/*.ts` 는 없다). 그 선을 따른다.

| 새 테스트 | 못박는 것 |
|---|---|
| `electron/pty/shell.test.ts` | 셸 경로 결정 — `$SHELL` 있음 / 없음(→`/bin/zsh`) / 윈도우(`%COMSPEC%`) / 로그인 플래그 |
| `src/state/shortcuts.test.ts` (추가) | `⌘↓`·`⌘↑`·`⌘⇧←→` 판정, `⌘⇧↕` 가 비어 있음, 기존 단축키 불변 |
| `src/state/useShellDrawer.test.tsx` | 펴기·접기·높이 clamp·`⌘↑` 로 올라와도 열린 채·다음 실행에 남기 |

### 손으로 확인할 것

**회귀가 이번 작업의 진짜 위험이다.** 돌아가는 claude 터미널을 건드리는데 `ipc/terminal.ts` 에는 테스트가 없다. 자동 테스트로는 못 잡으므로 앱을 띄워 확인한다.

1. claude 탭이 예전처럼 뜨고 입력이 먹는가
2. 히스토리에서 대화 이어 열기(`resumeId`)가 되는가
3. claude 를 죽였을 때 Enter 로 재기동되는가
4. 안 보는 탭의 활동 점과 완료 알림이 그대로인가
5. `@경로` 멘션·드래그 텍스트·브로드캐스트가 **셸이 아니라 claude 로** 가는가
6. 드로어를 접었다 펴도 셸 출력이 깨지지 않는가
7. 프로젝트를 닫으면 셸 프로세스도 사라지는가 (`ps` 로 확인)
8. `⌘⇧→` 가 프로젝트가 아니라 본문 탭을 넘기는가
9. 드로어에서 `npm run dev` 가 도는가 — 로그인 셸이 아니면 여기서 `command not found` 가 난다

5번이 대표적인 회귀 지점이다. 호출부 셋에 `'cli'` 를 박는 걸 하나라도 빠뜨리면 멘션이 셸로 들어간다.
다만 이 회귀는 타입체커가 잡았다 — 시그니처를 넓힌 순간 네 곳이 전부 컴파일 오류로 떴다.

## 범위 밖

이번에 하지 않는다.

- 드로어 안에 셸을 여러 개 (탭·분할)
- 드로어를 열 때 정해진 명령을 자동 실행
- 셸 출력 검색을 claude 터미널과 따로 두기 — `⌘F` 는 보고 있는 터미널 하나에만 건다
- 드로어를 오른쪽·위로 옮기기
