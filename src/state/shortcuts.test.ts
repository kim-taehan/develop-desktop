// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { shortcutOf } from './shortcuts'

/** KeyboardEvent 를 쓰지 않고 판정에 필요한 부분만 만든다 */
function key(
  value: string,
  modifiers: {
    meta?: boolean
    ctrl?: boolean
    shift?: boolean
    alt?: boolean
    code?: string
  } = {},
): KeyboardEvent {
  return {
    key: value,
    code: modifiers.code ?? '',
    metaKey: modifiers.meta === true,
    ctrlKey: modifiers.ctrl === true,
    shiftKey: modifiers.shift === true,
    altKey: modifiers.alt === true,
  } as KeyboardEvent
}

describe('shortcutOf — 찾기', () => {
  it('⌘P 는 파일 찾기, ⌃P 도 같다', () => {
    expect(shortcutOf(key('p', { meta: true }))).toEqual({ kind: 'files' })
    expect(shortcutOf(key('p', { ctrl: true }))).toEqual({ kind: 'files' })
  })

  it('⌘⇧F 는 내용 검색 (대문자로 와도 같다)', () => {
    expect(shortcutOf(key('f', { meta: true, shift: true }))).toEqual({ kind: 'search' })
    expect(shortcutOf(key('F', { meta: true, shift: true }))).toEqual({ kind: 'search' })
  })
})

describe('shortcutOf — 프로젝트 이동 (⌘)', () => {
  it('⌘1..⌘9 는 그 자리로 간다 (0-based 로 준다)', () => {
    expect(shortcutOf(key('1', { meta: true }))).toEqual({ kind: 'project-at', index: 0 })
    expect(shortcutOf(key('9', { meta: true }))).toEqual({ kind: 'project-at', index: 8 })
  })

  it('⌘0 은 아무것도 아니다 — 1 부터 세는 자리라 0 번 탭이 없다', () => {
    expect(shortcutOf(key('0', { meta: true }))).toBeNull()
  })

  it('⌘→ · ⌘← 는 앞뒤 프로젝트', () => {
    expect(shortcutOf(key('ArrowRight', { meta: true }))).toEqual({ kind: 'project-next' })
    expect(shortcutOf(key('ArrowLeft', { meta: true }))).toEqual({ kind: 'project-prev' })
  })

  // ⇧ 를 안 보던 시절에는 ⌘⇧→ 도 프로젝트를 넘겼다. 그 자리는 본문 탭이 가져갔다.
  it('⇧ 가 섞이면 프로젝트가 아니다', () => {
    expect(shortcutOf(key('ArrowRight', { meta: true, shift: true })))
      .not.toEqual({ kind: 'project-next' })
    expect(shortcutOf(key('ArrowLeft', { meta: true, shift: true })))
      .not.toEqual({ kind: 'project-prev' })
  })

  it('맨 화살표는 가져가지 않는다 — CLI 의 커서 이동이다', () => {
    expect(shortcutOf(key('ArrowRight'))).toBeNull()
    expect(shortcutOf(key('ArrowLeft'))).toBeNull()
  })
})

describe('shortcutOf — 본문 탭 이동 (⌘⇧ · ⌃)', () => {
  it('⌃Tab · ⌃⇧Tab 은 파일 탭을 오간다', () => {
    expect(shortcutOf(key('Tab', { ctrl: true }))).toEqual({ kind: 'tab-next' })
    expect(shortcutOf(key('Tab', { ctrl: true, shift: true }))).toEqual({ kind: 'tab-prev' })
  })

  it('⌘⇧→ · ⌘⇧← 도 같은 일을 한다 — 손이 화살표에 있을 때 쓴다', () => {
    expect(shortcutOf(key('ArrowRight', { meta: true, shift: true }))).toEqual({ kind: 'tab-next' })
    expect(shortcutOf(key('ArrowLeft', { meta: true, shift: true }))).toEqual({ kind: 'tab-prev' })
  })

  it('맨 ⇧Tab 은 가져가지 않는다 — CLI 의 모드 전환이다', () => {
    expect(shortcutOf(key('Tab', { shift: true }))).toBeNull()
    expect(shortcutOf(key('Tab'))).toBeNull()
  })
})

describe('shortcutOf — 층 사이 이동 (⌘↕)', () => {
  it('⌘↓ 는 셸 드로어로, ⌘↑ 는 본문으로', () => {
    expect(shortcutOf(key('ArrowDown', { meta: true }))).toEqual({ kind: 'drawer-focus' })
    expect(shortcutOf(key('ArrowUp', { meta: true }))).toEqual({ kind: 'main-focus' })
  })

  // 높이 조절이 쓸 자리다. 지금 뭔가로 먹히면 나중에 되찾기 어렵다.
  it('⌘⇧↕ 는 아직 비어 있다', () => {
    expect(shortcutOf(key('ArrowDown', { meta: true, shift: true }))).toBeNull()
    expect(shortcutOf(key('ArrowUp', { meta: true, shift: true }))).toBeNull()
  })

  it('맨 화살표는 가져가지 않는다 — CLI 의 히스토리 이동이다', () => {
    expect(shortcutOf(key('ArrowDown'))).toBeNull()
    expect(shortcutOf(key('ArrowUp'))).toBeNull()
  })
})

describe('shortcutOf — 브로드캐스트', () => {
  it('⌘⇧Enter 는 여러 프로젝트에 보내기', () => {
    expect(shortcutOf(key('Enter', { meta: true, shift: true }))).toEqual({ kind: 'broadcast' })
  })

  it('맨 Enter·⌘Enter 는 가져가지 않는다 — CLI 의 전송 키다', () => {
    expect(shortcutOf(key('Enter'))).toBeNull()
    expect(shortcutOf(key('Enter', { meta: true }))).toBeNull()
    expect(shortcutOf(key('Enter', { shift: true }))).toBeNull()
  })
})

describe('shortcutOf — 가로채지 않는 것', () => {
  it('CLI 의 조합은 그대로 넘긴다', () => {
    // shift 붙은 ⌘⇧P, ⌥ 가 섞인 것, 맨 글자, ⌃C
    //
    // ⌘F 는 여기 있었다. 뺀 이유: xterm 은 mac 의 ⌘ 조합 중 ⌘A 만 처리하고 나머지는
    // pty 로 보내지 않는다 (evaluateKeyboardEvent) — 넘겨 봐야 CLI 에 닿지 않는
    // 죽은 키였다. 이제 터미널 찾기가 쓴다.
    expect(shortcutOf(key('p', { meta: true, shift: true }))).toBeNull()
    expect(shortcutOf(key('p', { meta: true, alt: true }))).toBeNull()
    expect(shortcutOf(key('1', { meta: true, alt: true }))).toBeNull()
    expect(shortcutOf(key('p'))).toBeNull()
    expect(shortcutOf(key('c', { ctrl: true }))).toBeNull()
  })

  it('⌘⇧숫자도 넘긴다 — 자리 이동은 shift 없이만 받는다', () => {
    expect(shortcutOf(key('!', { meta: true, shift: true }))).toBeNull()
  })

  it('글자 치는 칸에서는 아무것도 안 가져간다 — ⌘← 는 줄 처음으로 가는 키다', () => {
    const input = document.createElement('input')
    expect(shortcutOf({ ...key('ArrowLeft', { meta: true }), target: input } as KeyboardEvent))
      .toBeNull()
  })

  it('터미널(xterm 의 숨은 textarea)에서는 듣는다', () => {
    const textarea = document.createElement('textarea')
    expect(shortcutOf({ ...key('ArrowRight', { meta: true }), target: textarea } as KeyboardEvent))
      .toEqual({ kind: 'project-next' })
  })
})

describe('터미널 찾기와 사이드바', () => {
  // xterm 이 mac 의 ⌘ 조합 중 ⌘A 만 pty 로 넘긴다 — ⌘F 는 지금까지 아무 일도 안 하던 키다
  it('⌘F 는 터미널 찾기다', () => {
    expect(shortcutOf(key('f', { meta: true }))).toEqual({ kind: 'terminal-find' })
  })

  // ⌘⇧F 는 이미 프로젝트 전체 내용 검색이다. 둘이 갈려야 한다.
  it('⌘⇧F 는 여전히 내용 검색이다', () => {
    expect(shortcutOf(key('f', { meta: true, shift: true }))).toEqual({ kind: 'search' })
  })

  it('⌘B 는 사이드바 접기다', () => {
    expect(shortcutOf(key('b', { meta: true }))).toEqual({ kind: 'sidebar-toggle' })
  })

  it('맨 f·b 는 그냥 글자다 — CLI 로 간다', () => {
    expect(shortcutOf(key('f'))).toBeNull()
    expect(shortcutOf(key('b'))).toBeNull()
  })
})
