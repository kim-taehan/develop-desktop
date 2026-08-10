import { useCallback, useEffect, useRef, useState } from 'react'

// 로그를 지켜보는 셸 칸. 펴고 접고, 높이를 재고, 어디에 포커스가 갈지를 쥔다.
//
// **앱 전체가 하나를 나눠 쓴다.** 프로젝트마다 다르면 탭을 옮길 때마다 본문 높이가
// 튄다 — 사이드바 폭이 앱 하나인 것과 같은 이유다. 칸 자체는 프로젝트마다 그려지고
// 여기서 정하는 것은 "펴져 있는가·얼마나·어디를 보는가" 뿐이다.
//
// 테마·언어·사이드바와 같은 레인(ui.json)에 남긴다. localStorage 가 아닌 이유는
// electron/ui/prefs.ts 에 적어 두었다 — 포장한 앱은 file:// 오리진이라 디스크에
// 쓰이지 않는다.

/** 이보다 낮으면 로그 두 줄도 안 보인다 — 접은 것과 다를 바 없다 */
const MIN = 80
const MAX = 720
const DEFAULT = 220

export interface ShellDrawer {
  open: boolean
  /** 지금 그릴 높이. **접혀 있어도 기억한다** — 0 으로 저장하면 돌아갈 자리를 잃는다. */
  height: number
  /**
   * 한 번이라도 편 적 있는가.
   *
   * 편 적 없으면 셸을 아예 안 띄운다. 열어 본 적도 없는 프로젝트마다 셸이 하나씩
   * 도는 것은 낭비다.
   */
  everOpened: boolean
  /** 지금 키가 어디로 가야 하는가 */
  focus: 'main' | 'drawer'
  /** ⌘↓ — 셸로 내려간다. 접혀 있으면 펴면서 간다. */
  goDown: () => void
  /** ⌘↑ — 본문으로 올라오면서 **접는다**. 칸은 내려가 있는 동안만 보인다. */
  goUp: () => void
  /** 접는다. 포커스는 본문으로 돌려준다 — 안 보이는 칸이 키를 쥐고 있으면 안 된다. */
  close: () => void
  startDrag: (event: React.MouseEvent) => void
  dragging: boolean
}

export function useShellDrawer(): ShellDrawer {
  const [open, setOpen] = useState(loadOpen)
  const [height, setHeight] = useState(loadHeight)
  const [focus, setFocus] = useState<'main' | 'drawer'>('main')
  const [dragging, setDragging] = useState(false)
  // 지난번에 편 채로 껐다면 이미 열어 본 것이다 — 켜자마자 셸이 서야 화면이 안 빈다
  const [everOpened, setEverOpened] = useState(loadOpen)
  // 드래그 중 상태 갱신마다 리스너를 다시 걸지 않으려고 ref 로 최신 높이를 든다
  const latest = useRef(height)

  const goDown = useCallback(() => {
    setOpen((current) => {
      if (!current) window.dev.setUiPref('shellDrawerOpen', '1')
      return true
    })
    setEverOpened(true)
    setFocus('drawer')
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    window.dev.setUiPref('shellDrawerOpen', '0')
    setFocus('main')
  }, [])

  // ⌘↑ 와 ⌄ 는 같은 일이다 — 올라오면 칸은 접힌다.
  // 셸 자체는 죽지 않는다(everOpened 가 남는다). 다시 ⌘↓ 하면 그때까지 흘러간
  // 출력이 그대로 있다.
  const goUp = close

  const startDrag = useCallback((event: React.MouseEvent) => {
    event.preventDefault()
    setDragging(true)
  }, [])

  useEffect(() => {
    if (!dragging) return

    // 칸은 아래에 붙어 있으므로 **바닥에서 커서까지의 거리**가 곧 높이다
    const onMove = (event: MouseEvent): void => {
      const next = clamp(window.innerHeight - event.clientY)
      latest.current = next
      setHeight(next)
    }
    // 끄는 동안이 아니라 손을 뗄 때 한 번만 쓴다 — 픽셀마다 쓰면 디스크를 두들긴다
    const onUp = (): void => {
      setDragging(false)
      window.dev.setUiPref('shellDrawerHeight', String(latest.current))
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [dragging])

  // 접힌 채로는 끌 손잡이가 없다 — 접는 순간 드래그를 끊어 두지 않으면
  // 마우스를 떼는 자리에서 높이가 엉뚱하게 저장된다.
  useEffect(() => {
    if (!open) setDragging(false)
  }, [open])

  return { open, height, everOpened, focus, goDown, goUp, close, startDrag, dragging }
}

function clamp(value: number): number {
  return Math.max(MIN, Math.min(MAX, value))
}

/** 모르는 값은 기본값으로 돌린다 — ui.json 은 손으로 고칠 수 있는 파일이다. */
function loadHeight(): number {
  const raw = Number(window.dev.uiPrefs.shellDrawerHeight)
  return Number.isFinite(raw) && raw > 0 ? clamp(raw) : DEFAULT
}

function loadOpen(): boolean {
  return window.dev.uiPrefs.shellDrawerOpen === '1'
}
