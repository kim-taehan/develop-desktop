import { useCallback, useState } from 'react'
import { LANGS, setCurrentLang, type Lang } from '../../shared/i18n/messages'

// UI 언어 선택. 고른 값은 메인이 ui.json 에 남긴다 — 테마(useTheme)와 같은 레인이다.
// localStorage 가 아닌 이유는 electron/ui/prefs.ts 에 적어 두었다 (file:// 오리진).
//
// 렌더 도중 setCurrentLang 으로 모듈 스토어에 반영하는 이유: 이렇게 해야 같은 렌더
// 패스에서 App 아래 자식들이 부르는 t() 가 올바른 언어를 읽는다.
// (effect 로 미루면 첫 페인트가 한 박자 늦게 바뀐다.)

const DEFAULT_LANG: Lang = 'en'

export interface LangState {
  lang: Lang
  setLang: (lang: Lang) => void
}

export function useLang(): LangState {
  const [lang, setLangState] = useState<Lang>(readStored)

  setCurrentLang(lang)

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    window.dev.setUiPref('lang', next)
  }, [])

  return { lang, setLang }
}

/** 모르는 값은 기본값으로 돌린다 — ui.json 은 손으로 고칠 수 있는 파일이다. */
function readStored(): Lang {
  const stored = window.dev.uiPrefs.lang
  if ((LANGS as readonly string[]).includes(stored)) return stored as Lang
  return DEFAULT_LANG
}
