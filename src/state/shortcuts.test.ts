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

  it('맨 화살표는 가져가지 않는다 — CLI 의 커서 이동이다', () => {
    expect(shortcutOf(key('ArrowRight'))).toBeNull()
    expect(shortcutOf(key('ArrowLeft'))).toBeNull()
  })
})

describe('shortcutOf — 본문 탭 이동 (⌃)', () => {
  it('⌃Tab · ⌃⇧Tab 은 파일 탭을 오간다', () => {
    expect(shortcutOf(key('Tab', { ctrl: true }))).toEqual({ kind: 'tab-next' })
    expect(shortcutOf(key('Tab', { ctrl: true, shift: true }))).toEqual({ kind: 'tab-prev' })
  })

  it('맨 ⇧Tab 은 가져가지 않는다 — CLI 의 모드 전환이다', () => {
    expect(shortcutOf(key('Tab', { shift: true }))).toBeNull()
    expect(shortcutOf(key('Tab'))).toBeNull()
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
    // shift 없는 ⌘F, shift 붙은 ⌘⇧P, ⌥ 가 섞인 것, 맨 글자, ⌃C
    expect(shortcutOf(key('f', { meta: true }))).toBeNull()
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
