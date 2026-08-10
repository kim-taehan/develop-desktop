import { useCallback, useEffect, useState } from 'react'

// 테마 선택. 고른 값은 메인이 ui.json 에 남긴다 — localStorage 가 아닌 이유는
// electron/ui/prefs.ts 에 적어 두었다 (file:// 오리진은 디스크에 안 쓰인다).
//
// 팔레트는 davis-code-desktop 에서 가져왔다 (순수 자산이라 다시 만들 이유가 없다).
// **운영체제를 따라가는 '시스템' 은 두지 않는다** — 고른 대로만 보인다.

/** 순서가 곧 설정 화면의 순서다 — 많이 쓰는 것부터. */
export const THEMES = [
  'dark',
  'paper',
  'ivory',
  'dracula',
  'graphite',
  'nord',
  'slate',
  'solarized',
] as const

export type Theme = (typeof THEMES)[number]

const DEFAULT_THEME: Theme = 'dark'

export interface ThemeState {
  choice: Theme
  setChoice: (choice: Theme) => void
}

export function useTheme(): ThemeState {
  const [choice, setChoiceState] = useState<Theme>(readStored)

  // CSS 는 data-theme 속성으로 분기한다
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', choice)
  }, [choice])

  const setChoice = useCallback((next: Theme) => {
    setChoiceState(next)
    window.dev.setUiPref('theme', next)
  }, [])

  return { choice, setChoice }
}

/**
 * 견본에 쓸 대표 색. CSS 팔레트에서 뽑은 값이라 **바꿀 때 함께 고쳐야 한다**.
 */
export const THEME_SWATCH: Record<Theme, { bg: string; fg: string; accent: string }> = {
  dark: { bg: '#16181d', fg: '#e6e8ec', accent: '#6aa5ff' },
  paper: { bg: '#ffffff', fg: '#1f2328', accent: '#0969da' },
  ivory: { bg: '#faf8f3', fg: '#322f28', accent: '#217f74' },
  dracula: { bg: '#282a36', fg: '#f8f8f2', accent: '#bd93f9' },
  graphite: { bg: '#202225', fg: '#e8eaed', accent: '#8fb0cc' },
  nord: { bg: '#2e3440', fg: '#d8dee9', accent: '#88c0d0' },
  slate: { bg: '#f1f3f5', fg: '#2c353d', accent: '#456b93' },
  solarized: { bg: '#002b36', fg: '#839496', accent: '#268bd2' },
}

/** 한 줄 설명. 이름만으로는 무엇이 다른지 알 수 없다. */
export const THEME_DESC: Record<Theme, string> = {
  dark: 'Default. A dark theme with a blue cast',
  paper: 'Pure white background. Crisp in bright rooms',
  ivory: 'Warm ivory with teal accents. Easy on the eyes',
  dracula: 'A bold dark theme with purple accents',
  graphite: 'A calm gray-toned dark with muted saturation',
  nord: 'Arctic blue-gray dark (Nord)',
  slate: 'Cool gray light — the bright counterpart of Graphite',
  solarized: 'The classic Solarized dark on a deep teal background',
}

export const THEME_LABEL: Record<Theme, string> = {
  dark: 'Dark',
  paper: 'Paper white',
  ivory: 'Warm ivory',
  dracula: 'Dracula',
  graphite: 'Graphite',
  nord: 'Nord',
  slate: 'Slate',
  solarized: 'Solarized dark',
}

/** 모르는 값은 기본값으로 돌린다 — ui.json 은 손으로 고칠 수 있는 파일이다. */
function readStored(): Theme {
  const stored = window.dev.uiPrefs.theme
  if ((THEMES as readonly string[]).includes(stored)) return stored as Theme
  return DEFAULT_THEME
}
