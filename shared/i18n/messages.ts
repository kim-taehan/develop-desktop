import { ko } from './ko'
import { zh } from './zh'

// UI 다국어. **영어 원문 자체가 키다** — 별도 키를 발명하지 않는다.
//
// t('Close') 는 현재 언어의 번역을 돌려주고, 번역이 없으면 영어 원문을 그대로 낸다.
// 그래서 아직 사전에 없는 문구도 최소한 영어로는 보인다 (누락돼도 안전).
//
// 한국어는 중국어와 같은 자리다 — 사전 하나일 뿐 특별하지 않다. 코드에 적히는 말은
// 영어로 통일하고, 한국어로 보고 싶으면 설정에서 고른다.
//
// 정본은 ui.json 이다 (useLang). 테마와 같은 레인이다.

/** 선택기 순서가 곧 이 순서다. 기본값(영어)이 맨 앞이다. */
export const LANGS = ['en', 'ko', 'zh'] as const

export type Lang = (typeof LANGS)[number]

/** 각 언어의 이름은 그 언어로 적는다 (번역하지 않는다). */
export const LANG_LABEL: Record<Lang, string> = {
  en: 'English',
  ko: '한국어',
  zh: '中文',
}

// 영어는 사전이 없다 — 키가 곧 영어다
const DICTS: Record<Exclude<Lang, 'en'>, Record<string, string>> = { ko, zh }

let currentLang: Lang = 'en'

export function setCurrentLang(lang: Lang): void {
  currentLang = lang
}

export function getCurrentLang(): Lang {
  return currentLang
}

/** 현재 언어의 번역. 영어이거나 번역이 없으면 원문 그대로. */
export function t(en: string): string {
  if (currentLang === 'en') return en
  return DICTS[currentLang][en] ?? en
}

/**
 * 값이 낀 문구. 자리는 `{0}`·`{1}` 로 적는다.
 *
 * 문장을 조각내 t() 를 여러 번 부르지 않는 이유는 **어순**이다 —
 * "Version 1.2 is ready" 의 조각 순서는 언어마다 다르다. 문장 하나를 통째로
 * 키로 두어야 옮기는 쪽이 자리를 옮길 수 있다.
 */
export function tf(en: string, ...values: (string | number)[]): string {
  return t(en).replace(/\{(\d+)\}/g, (_, index: string) => String(values[Number(index)] ?? ''))
}
