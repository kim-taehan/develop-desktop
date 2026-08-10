import { afterEach, describe, expect, it } from 'vitest'
import { LANGS, LANG_LABEL, setCurrentLang, t, tf } from './messages'
import { ko } from './ko'
import { zh } from './zh'

// 사전은 모듈 스토어를 공유한다 — 시험 하나가 바꾼 언어가 다음 시험으로 새지 않게 되돌린다
afterEach(() => setCurrentLang('en'))

describe('t — 폴백', () => {
  it('영어면 원문 그대로다', () => {
    setCurrentLang('en')
    expect(t('UI language')).toBe('UI language')
  })

  // 사전에 아직 안 옮긴 문구가 빈칸이나 키로 새어 나오면 화면이 깨진 것처럼 보인다
  it('번역이 없으면 영어 원문이 나온다 — 누락돼도 화면은 읽힌다', () => {
    setCurrentLang('ko')
    expect(t('Not translated yet')).toBe('Not translated yet')
  })

  it('번역이 있으면 그 언어로 나온다', () => {
    setCurrentLang('ko')
    expect(t('UI language')).toBe('UI 언어')

    setCurrentLang('zh')
    expect(t('UI language')).toBe('界面语言')
  })
})

describe('언어 선택기 목록', () => {
  it('기본값인 영어가 맨 앞이다', () => {
    expect(LANGS[0]).toBe('en')
  })

  // 한국어는 중국어와 같은 자리다 — 사전 하나일 뿐 특별하지 않다
  it('한국어와 중국어가 같은 레벨이다 — 둘 다 사전으로만 존재한다', () => {
    expect(LANGS).toContain('ko')
    expect(LANGS).toContain('zh')
    expect(Object.keys(ko).length).toBeGreaterThan(0)
    expect(Object.keys(zh).length).toBeGreaterThan(0)
  })

  it('고를 수 있는 언어마다 이름이 있다 — 이름 없는 항목은 고를 수 없다', () => {
    for (const code of LANGS) expect(LANG_LABEL[code]).toBeTruthy()
  })

  // 못 읽는 언어로 적어 두면 잘못 고른 사용자가 되돌아올 방법이 없다
  it('언어 이름은 번역하지 않는다 — 어느 언어에서 보든 같다', () => {
    setCurrentLang('zh')
    expect(t(LANG_LABEL.ko)).toBe('한국어')
  })
})

describe('tf — 값이 낀 문구', () => {
  it('자리에 값을 끼운다', () => {
    setCurrentLang('en')
    expect(tf('Version {0} — up to date', '0.3.1')).toBe('Version 0.3.1 — up to date')
  })

  it('값이 여럿이면 번호대로 간다', () => {
    setCurrentLang('ko')
    expect(tf('New version {0} — you are on {1}', '0.4.0', '0.3.1')).toBe(
      '새 버전 0.4.0 — 지금은 0.3.1',
    )
  })

  // 번역문이 자리를 옮겨도 값은 따라가야 한다 — 조각내지 않고 문장을 통째로 키로 둔 이유다
  it('번역문의 자리 순서를 따른다', () => {
    setCurrentLang('ko')
    expect(tf('Download and install {0}', '0.4.0')).toBe('0.4.0 내려받아 설치')
  })
})

// 한쪽 사전에만 줄을 더하면 그 언어에서만 영어가 튀어나온다 — 눈으로는 잘 안 잡힌다
describe('사전 정합', () => {
  it('ko 와 zh 가 같은 키를 덮는다', () => {
    expect(Object.keys(ko).sort()).toEqual(Object.keys(zh).sort())
  })

  // 키가 영어여야 폴백이 영어로 선다 — 한글 키가 남으면 그 자리만 한국어로 샌다
  it('사전의 키에 한글이 없다', () => {
    for (const key of [...Object.keys(ko), ...Object.keys(zh)]) {
      expect(/[가-힣]/.test(key), key).toBe(false)
    }
  })

  // 한 사전의 블록을 다른 사전에 통째로 붙여 넣는 실수는 컴파일도 되고 키도 맞는다 —
  // 남는 자국은 글자뿐이다. ko 에 한자만, zh 에 한글만 있는 값은 옮겨온 자리다.
  it('사전에 다른 언어의 글자가 섞이지 않는다', () => {
    const hangul = /[가-힣]/
    const hanzi = /[一-鿿]/

    for (const [key, value] of Object.entries(ko)) {
      expect(hanzi.test(value) && !hangul.test(value), key).toBe(false)
    }
    for (const [key, value] of Object.entries(zh)) {
      expect(hangul.test(value) && !hanzi.test(value), key).toBe(false)
    }
  })

  it('번역이 빈 문자열인 키는 없다', () => {
    for (const [key, value] of [...Object.entries(ko), ...Object.entries(zh)]) {
      expect(value, key).not.toBe('')
    }
  })

  // 번역문이 {0} 을 빠뜨리면 버전이나 사유가 화면에서 통째로 사라진다
  it('키에 있는 자리표시자는 번역문에도 그대로 있다', () => {
    const slots = (text: string): string[] => (text.match(/\{\d+\}/g) ?? []).sort()

    for (const dict of [ko, zh]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(slots(value), key).toEqual(slots(key))
      }
    }
  })
})
