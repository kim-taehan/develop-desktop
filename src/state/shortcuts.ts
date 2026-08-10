// 창 단축키 판정.
//
// 두 자리에서 같은 판단을 해야 한다: document 리스너(무엇을 할지)와
// xterm 의 키 핸들러(CLI 에게 보내지 말지). 규칙이 갈리면 터미널에 포커스가
// 있을 때만 안 듣는 식으로 어긋난다 — 그래서 판정은 여기 한 곳에 둔다.
//
// 가로채는 범위는 좁게 잡는다. CLI 가 쓰는 조합(⇧Tab 등)을 뺏으면
// 그 CLI 를 쓰는 동안 되돌릴 방법이 없다.
//
// **⌘ 조합은 애초에 CLI 에 닿지 않는다.** xterm 은 mac 에서 ⌘A(전체 선택)만 처리하고
// 나머지 ⌘ 키는 pty 로 보내지 않는다 (evaluateKeyboardEvent). 그래서 ⌘F·⌘B 를
// 우리가 쓰는 것은 뺏는 것이 아니라 죽어 있던 자리를 쓰는 것이다. ⌃ 조합은 다르다 —
// 그건 진짜로 CLI 에 간다.

// 이동 단축키는 층으로 나눈다: **⌘ 는 바깥(프로젝트), ⌘⇧ 와 ⌃ 는 안쪽(파일 탭)**.
// 화면의 층과 같은 순서라 어느 것이 무엇을 옮기는지 외울 것이 없다.
//
// 같은 일을 두 손으로 할 수 있게 둔다 — 화살표(⌘⇧←→)와 Tab(⌃Tab) 둘 다 본문 탭을
// 옮긴다. 손이 이미 어디에 있느냐에 따라 가까운 쪽을 쓰면 된다.

export type Shortcut =
  | { kind: 'files' }
  | { kind: 'search' }
  | { kind: 'project-next' }
  | { kind: 'project-prev' }
  /** 몇 번째 프로젝트 탭인가 (0-based) */
  | { kind: 'project-at'; index: number }
  | { kind: 'tab-next' }
  | { kind: 'tab-prev' }
  /** 여러 프로젝트에 같은 지시 보내기 */
  | { kind: 'broadcast' }
  /** 터미널에 흘러간 출력에서 글자 찾기 */
  | { kind: 'terminal-find' }
  /** 사이드바를 접었다 편다 */
  | { kind: 'sidebar-toggle' }
  /** ⌘↓ — 아래 셸 드로어로 내려간다. 닫혀 있으면 열면서 간다. */
  | { kind: 'drawer-focus' }
  /** ⌘↑ — 본문으로 올라온다. **드로어는 열어 둔다** — 로그를 보며 치는 것이 이 기능이다. */
  | { kind: 'main-focus' }

/**
 * 이 키가 창 단축키인가. 아니면 null.
 *
 * 글자를 치는 칸(탭 이름 편집·찾기 입력)에서는 아무것도 가로채지 않는다 —
 * 거기서 ⌘← 는 "줄 처음으로" 다. **textarea 는 빼지 않는다**: 터미널에 포커스가
 * 있을 때 실제 포커스는 xterm 이 숨겨 둔 textarea 라, 빼면 정작 터미널에서 안 듣는다.
 */
export function shortcutOf(event: KeyboardEvent): Shortcut | null {
  if (event.target instanceof HTMLInputElement) return null
  // ⌥ 가 섞이면 다른 조합이다 — CLI 몫으로 넘긴다
  if (event.altKey) return null

  const key = event.key.toLowerCase()

  // ⌃Tab / ⌃⇧Tab — 본문 탭. 터미널의 ⇧Tab(모드 전환)은 ⌃ 가 없어 여기 걸리지 않는다.
  if (event.ctrlKey && key === 'tab') {
    return event.shiftKey ? { kind: 'tab-prev' } : { kind: 'tab-next' }
  }

  if (!(event.metaKey || event.ctrlKey)) return null

  // ⌘⇧Enter — 여러 프로젝트에 보내기. 맨 Enter 는 CLI 의 전송 키이므로 shift 가 있어야 받는다.
  if (key === 'enter' && event.shiftKey) return { kind: 'broadcast' }

  if (key === 'p' && !event.shiftKey) return { kind: 'files' }
  if (key === 'f' && event.shiftKey) return { kind: 'search' }

  // ⌘F — 터미널 안에서 찾기. **CLI 에게서 뺏는 것이 아니다**: xterm 은 mac 의 ⌘ 조합 중
  // ⌘A(전체 선택)만 처리하고 나머지는 pty 로 보내지 않는다 (evaluateKeyboardEvent).
  // 즉 지금까지 ⌘F 는 아무 일도 안 하던 키다.
  if (key === 'f' && !event.shiftKey) return { kind: 'terminal-find' }

  // ⌘B — 사이드바 접기. 좁은 화면에서 터미널을 넓게 쓰는 유일한 방법이다.
  if (key === 'b' && !event.shiftKey) return { kind: 'sidebar-toggle' }

  // ⌘→ · ⌘← — 프로젝트를 오간다. ⇧ 가 섞이면 한 층 안쪽인 본문 탭 몫이다.
  //
  // **여기서 ⇧ 를 보기 시작했다.** 전에는 안 봐서 ⌘⇧→ 도 프로젝트를 넘겼다 —
  // 그 자리를 탭 이동에 내주었으므로 이제는 갈라 받는다.
  if (key === 'arrowright') {
    return event.shiftKey ? { kind: 'tab-next' } : { kind: 'project-next' }
  }
  if (key === 'arrowleft') {
    return event.shiftKey ? { kind: 'tab-prev' } : { kind: 'project-prev' }
  }

  // ⌘↓ · ⌘↑ — 층 사이를 오간다 (본문 ↕ 셸 드로어).
  //
  // 좌우가 같은 층 안이면 상하는 층 사이다. ⇧ 조합은 비워 둔다 — 높이 조절 몫이다.
  if (!event.shiftKey && key === 'arrowdown') return { kind: 'drawer-focus' }
  if (!event.shiftKey && key === 'arrowup') return { kind: 'main-focus' }

  // ⌘1..⌘9 — 프로젝트 자리로 바로 간다
  if (!event.shiftKey && key >= '1' && key <= '9') {
    return { kind: 'project-at', index: Number(key) - 1 }
  }

  return null
}
