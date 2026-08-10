// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useSidebarWidth } from './useSidebarWidth'
import type { UiPrefs } from '../../shared/ipc/types'

/** 이 훅이 부르는 창구는 uiPrefs 와 setUiPref 둘뿐이다. 쓴 값은 그대로 되읽힌다. */
function stubUiPrefs(initial: Partial<UiPrefs> = {}): UiPrefs {
  const prefs: UiPrefs = {
    theme: '',
    lang: '',
    sidebarWidth: '',
    sidebarCollapsed: '',
    shellDrawerOpen: '',
    shellDrawerHeight: '',
    ...initial,
  }
  window.dev = {
    uiPrefs: prefs,
    setUiPref: (key: keyof UiPrefs, value: string) => {
      prefs[key] = value
    },
  } as unknown as Window['dev']
  return prefs
}

describe('useSidebarWidth — 접기', () => {
  it('접으면 폭이 0 이다 — 사이드바 자리가 통째로 사라진다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useSidebarWidth())
    const open = result.current.width
    expect(open).toBeGreaterThan(0)

    act(() => result.current.toggle())
    expect(result.current.collapsed).toBe(true)
    expect(result.current.width).toBe(0)
  })

  // 접힌 상태를 폭 0 으로 저장하면 다시 펼 때 돌아갈 자리가 없어 기본값으로 리셋된다
  it('다시 펴면 접기 전 폭으로 돌아온다', () => {
    stubUiPrefs({ sidebarWidth: '420' })
    const { result } = renderHook(() => useSidebarWidth())
    expect(result.current.width).toBe(420)

    act(() => result.current.toggle())
    act(() => result.current.toggle())
    expect(result.current.width).toBe(420)
  })

  // localStorage 는 file:// 오리진에서 디스크에 안 쓰인다 — 저장은 메인을 거쳐야 남는다
  it('접은 것은 다음 실행에도 남는다', () => {
    const prefs = stubUiPrefs()
    const first = renderHook(() => useSidebarWidth())
    act(() => first.result.current.toggle())
    expect(prefs.sidebarCollapsed).toBe('1')
    first.unmount()

    const second = renderHook(() => useSidebarWidth())
    expect(second.result.current.collapsed).toBe(true)
  })

  it('저장된 폭이 없으면 기본값으로 편다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useSidebarWidth())
    expect(result.current.collapsed).toBe(false)
    expect(result.current.width).toBe(280)
  })

  // 상한·하한 밖의 값이 저장돼 있어도 화면을 깨지 않는다
  it('저장된 폭을 상한 안으로 자른다', () => {
    stubUiPrefs({ sidebarWidth: '9999' })
    const { result } = renderHook(() => useSidebarWidth())
    expect(result.current.width).toBe(560)
  })
})
