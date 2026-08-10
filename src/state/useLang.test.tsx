// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useLang } from './useLang'
import { getCurrentLang, setCurrentLang, t } from '../../shared/i18n/messages'

afterEach(() => setCurrentLang('en'))

/** 이 훅이 부르는 창구는 uiPrefs 와 setUiPref 둘뿐이다. 쓴 값은 그대로 되읽힌다. */
function stubUiPrefs(initial: { theme?: string; lang?: string } = {}): { lang: string } {
  const prefs = { theme: initial.theme ?? '', lang: initial.lang ?? '' }
  window.dev = {
    uiPrefs: prefs,
    setUiPref: (key: 'theme' | 'lang', value: string) => {
      prefs[key] = value
    },
  } as unknown as Window['dev']
  return prefs
}

describe('useLang', () => {
  it('고른 적이 없으면 영어다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useLang())
    expect(result.current.lang).toBe('en')
  })

  it('지난번에 고른 언어로 시작한다', () => {
    stubUiPrefs({ lang: 'zh' })
    const { result } = renderHook(() => useLang())
    expect(result.current.lang).toBe('zh')
  })

  // localStorage 는 file:// 오리진에서 디스크에 안 쓰인다 — 저장은 메인을 거쳐야 남는다
  it('고르면 메인에 넘겨 저장한다', () => {
    const prefs = stubUiPrefs()
    const { result } = renderHook(() => useLang())

    act(() => result.current.setLang('ko'))
    expect(prefs.lang).toBe('ko')
  })

  it('모르는 값이 저장돼 있으면 영어로 돌아간다', () => {
    stubUiPrefs({ lang: 'kl' })
    const { result } = renderHook(() => useLang())
    expect(result.current.lang).toBe('en')
  })

  // effect 로 미루면 첫 페인트가 한 박자 늦게 바뀐다 — 렌더 도중 반영해야 하는 이유다
  it('렌더가 끝난 시점에 t() 가 이미 새 언어를 읽는다', () => {
    stubUiPrefs()
    const { result } = renderHook(() => useLang())

    act(() => result.current.setLang('zh'))
    expect(getCurrentLang()).toBe('zh')
    expect(t('UI language')).toBe('界面语言')
  })
})
