// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useShellDrawer } from './useShellDrawer'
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

describe('useShellDrawer — 펴고 접기', () => {
  it('처음에는 접혀 있고 셸을 띄우지 않는다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useShellDrawer())
    expect(result.current.open).toBe(false)
    // 열어 본 적 없는 프로젝트마다 셸이 도는 것은 낭비다
    expect(result.current.everOpened).toBe(false)
    expect(result.current.focus).toBe('main')
  })

  it('⌘↓ 는 접혀 있으면 펴면서 내려간다 — 여는 키가 따로 없다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useShellDrawer())

    act(() => result.current.goDown())
    expect(result.current.open).toBe(true)
    expect(result.current.focus).toBe('drawer')
    expect(result.current.everOpened).toBe(true)
  })

  // 칸은 내려가 있는 동안만 보인다 — 올라오면 접는다
  it('⌘↑ 로 올라오면 드로어를 접는다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useShellDrawer())

    act(() => result.current.goDown())
    act(() => result.current.goUp())
    expect(result.current.focus).toBe('main')
    expect(result.current.open).toBe(false)
    // 셸은 죽지 않는다 — 다시 내려가면 그때까지의 출력이 그대로 있어야 한다
    expect(result.current.everOpened).toBe(true)
  })

  it('접으면 포커스를 본문으로 돌려준다 — 안 보이는 칸이 키를 쥐면 안 된다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useShellDrawer())

    act(() => result.current.goDown())
    act(() => result.current.close())
    expect(result.current.open).toBe(false)
    expect(result.current.focus).toBe('main')
  })
})

describe('useShellDrawer — 기억하기', () => {
  // localStorage 는 file:// 오리진에서 디스크에 안 쓰인다 — 저장은 메인을 거쳐야 남는다
  it('편 것은 다음 실행에도 남고, 그때는 곧바로 셸을 띄운다', () => {
    const prefs = stubUiPrefs()
    const first = renderHook(() => useShellDrawer())
    act(() => first.result.current.goDown())
    expect(prefs.shellDrawerOpen).toBe('1')
    first.unmount()

    const second = renderHook(() => useShellDrawer())
    expect(second.result.current.open).toBe(true)
    // 지난번에 편 채로 껐으니 이미 열어 본 것이다 — 켜자마자 서야 화면이 안 빈다
    expect(second.result.current.everOpened).toBe(true)
  })

  it('접은 것도 남는다', () => {
    const prefs = stubUiPrefs({ shellDrawerOpen: '1' })
    const { result } = renderHook(() => useShellDrawer())
    act(() => result.current.close())
    expect(prefs.shellDrawerOpen).toBe('0')
  })

  it('저장된 높이가 없으면 기본값이다', () => {
    stubUiPrefs()
    expect(renderHook(() => useShellDrawer()).result.current.height).toBe(220)
  })

  it('저장된 높이를 그대로 쓴다', () => {
    stubUiPrefs({ shellDrawerHeight: '360' })
    expect(renderHook(() => useShellDrawer()).result.current.height).toBe(360)
  })

  // 상한·하한 밖의 값이 저장돼 있어도 화면을 깨지 않는다
  it('저장된 높이를 상한·하한 안으로 자른다', () => {
    stubUiPrefs({ shellDrawerHeight: '9999' })
    expect(renderHook(() => useShellDrawer()).result.current.height).toBe(720)

    stubUiPrefs({ shellDrawerHeight: '5' })
    expect(renderHook(() => useShellDrawer()).result.current.height).toBe(80)
  })

  // 접힌 상태를 높이 0 으로 저장하면 다시 펼 때 돌아갈 자리를 잃는다
  it('접어도 높이는 그대로 기억한다', () => {
    stubUiPrefs({ shellDrawerHeight: '300' })
    const { result } = renderHook(() => useShellDrawer())

    act(() => result.current.goDown())
    act(() => result.current.close())
    expect(result.current.height).toBe(300)
  })
})
