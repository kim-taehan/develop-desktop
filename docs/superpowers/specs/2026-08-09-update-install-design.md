# 앱이 스스로 받아 설치하는 업데이트 (macOS)

2026-08-09

## 왜

지금 인앱 업데이트는 `shell.openExternal(assetUrl)` 로 끝난다 — 브라우저가 zip 을 받는다.
**브라우저가 받은 파일에는 `com.apple.quarantine` 이 붙는다.** 이 앱은 서명이 없어
(Apple Developer 계정 없음, `electron-builder.yml` 의 `identity: null`) Gatekeeper 가 그 자리에서
막는다:

> 'Develop Desktop'을(를) 열지 않음 — Apple은 … 악성 코드가 없음을 확인할 수 없습니다.

macOS 15 부터는 이 대화상자에 「그래도 열기」가 없다. 시스템 설정까지 들어가거나 `xattr` 을
직접 쳐야 한다. 설정 화면이 그 명령 한 줄을 복사하도록 안내하고는 있지만, **받는 길과 여는 길이
갈라져 있는 한 사용자는 매번 이 벽을 만난다.**

`install.sh` 만 이 문제가 없다 — 받은 직후 `xattr -dr` 을 돌리기 때문이다. 즉 해법은 이미
스크립트 안에 있고, 앱이 그것을 하지 않을 뿐이다.

## 무엇을 만드는가

설정의 `{version} 내려받기` 를 **`{version} 내려받아 설치`** 로 바꾼다. 앱이 직접 받아 풀고
검증하고, 사용자가 고른 시점에 자기 자신을 교체한다. 브라우저를 거치지 않으므로 quarantine 이
애초에 붙지 않는다 — 대화상자가 사라지는 것이 아니라 **뜰 이유가 없어진다.**

### 원칙을 어디까지 바꾸는가

`electron/update/watch.ts` 와 `electron/ipc/updates.ts` 는 "스스로 갈아 끼우지 않는다 —
서명이 없는 앱을 우리가 임의로 바꿔치기하면 무엇이 도는지 아무도 모르게 된다" 를 못박아 두고 있다.

이 원칙을 **"사용자가 누르지 않으면 갈아 끼우지 않는다"** 로 좁힌다. 조용한 바꿔치기 금지는
그대로다 — 자동 다운로드도, 자동 설치도 없다. 바뀌는 것은 명시적으로 누른 뒤의 경로뿐이다.

### 화면

```
idle        [0.4.0 내려받아 설치]  [지금 확인]
downloading [▓▓▓▓▓░░░░░ 47%]
ready       새 버전 0.4.0 준비됨   [지금 재시작] [나중에]
failed      설치하지 못했습니다: <사유>
            [브라우저로 받기]  xattr -dr … [복사]
```

「나중에」를 고르면 받아 둔 것을 지니고 있다가 **다음 종료 때 조용히 교체한다** (재실행 없음).
이 앱은 터미널 세션(pty)을 물고 있어 종료가 곧 세션 유실이므로, 그 순간을 사용자가 고르게 한다.

### 정한 것과 그 이유

- **Windows 는 손대지 않는다.** NSIS oneClick 설치 프로그램이 종료·교체를 스스로 하므로 이
  문제가 없다. SmartScreen 은 다른 사안이고, 이번 변경에 얹으면 검증할 것이 두 배가 된다.
- **실패하면 지금 길로 되돌아간다.** 검증이든 권한이든 걸리면 브라우저 다운로드 + `xattr` 힌트를
  보여준다. 새 길이 막혔다고 받을 방법이 없어지면 안 된다.
- **`sudo` 를 묻지 않는다.** 대상 폴더에 쓸 수 없으면 사유만 보여주고 멈춘다 — `install.sh` 가
  `/Applications` 에 못 쓰면 `~/Applications` 로 물러서는 것과 같은 태도다.
- **받아 둔 것은 `userData/update/<version>/` 에 둔다.** `/tmp` 가 아니다 — 「나중에」를 고르면
  다음 종료까지, 즉 재부팅을 건너서까지 살아 있어야 한다.

## 구조

### `electron/update/download.ts` — 받아서 풀고 검증한다

- `net.fetch` 를 쓴다. `check.ts` 와 같은 이유다 — 회사 프록시와 사내 CA 를 Chromium 의 네트워크
  스택은 알지만 Node 의 fetch 는 모른다.
- 응답 스트림을 읽으며 `Content-Length` 대비 진행률을 콜백으로 올린다. 길이를 모르면 받은 바이트만
  전한다 (퍼센트 없음).
- 압축 해제는 **`/usr/bin/ditto -x -k`** 다. `unzip` 은 Electron 프레임워크의 심볼릭 링크를
  실체 파일로 펴 버려서, 풀리기는 하는데 앱이 안 뜬다.
- 검증을 통과해야만 설치 가능으로 표시한다:
  1. `codesign --verify` — ad-hoc 서명이 성한가 (`after-pack.mjs` 가 붙인 그것)
  2. `Info.plist` 의 `CFBundleShortVersionString` 이 기대한 버전인가
- 안전빵으로 `xattr -dr com.apple.quarantine` 을 한 번 더 돌린다. `net.fetch` 로 받은 파일에는
  붙지 않지만, 붙었을 때의 증상이 "설치는 됐는데 안 열림" 이라 되돌리기가 비싸다.

### `electron/update/replace.ts` — 순수 계산

돌고 있는 자기 자신은 지울 수 없다. 그래서 **셸 스크립트를 만들어 분리 실행하고 앱은 종료한다.**
이 파일은 그 스크립트 문자열과 경로 유도만 담당한다 — 부수 효과가 없어 시험할 수 있다.

- `bundleRootOf(exePath)` — `.../Develop Desktop.app/Contents/MacOS/Develop Desktop` 에서
  번들 루트를 얻는다. 있던 자리(`/Applications` 든 `~/Applications` 든)에 그대로 되돌려 놓기 위함이다.
- `replaceScript({ pid, staged, target, relaunch })` — PID 가 사라질 때까지 기다렸다가
  `rm -rf` + `mv`, `relaunch` 면 `open`. 경로에 공백이 있으므로 전부 인용한다.

### `electron/update/install.ts` — 상태 기계

`idle → downloading → ready → (교체)`. 실패하면 `failed` 로 가고 사유를 지닌다.
「지금 재시작」과 「나중에」(종료 시점)가 같은 교체 경로를 쓰되 `relaunch` 만 다르다.

### 상태와 IPC

`UpdateStatus` 에 설치 진행을 붙인다. 결과는 **기존 `updateEvent` 한 길로만** 흘린다 —
"두 길이면 어느 쪽이 최신인지 다툰다" 는 기존 주석 그대로다.

```ts
install: {
  phase: 'idle' | 'downloading' | 'ready' | 'failed'
  percent: number       // downloading 일 때. 길이를 모르면 -1
  error: string | null
}
```

새 채널 둘: `installUpdate` (받기 시작), `restartForUpdate` (지금 재시작).
「나중에」는 채널이 없다 — `ready` 인 채로 두면 `before-quit` 이 헬퍼만 띄운다.

## 시험

부수 효과가 없는 것만 vitest 로 덮는다 (`shared/update/release.test.ts` 와 같은 방식):

- `bundleRootOf` — 정상 경로, `.app` 밖(개발 중 실행), 끝 슬래시
- `replaceScript` — 공백 있는 경로 인용, `relaunch` 유무의 차이
- 진행률 계산 — `Content-Length` 가 없을 때 `-1`

손으로 확인하는 것: 0.3.0 을 설치해 두고 `DEVDESK_UPDATE_FORCE=1` 로 띄워 실제 자산을 받아
같은 자리에 덮어쓴 뒤, 재시작한 앱이 대화상자 없이 뜨는지.
