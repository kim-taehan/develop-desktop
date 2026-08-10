import { useCallback, useEffect, useRef, useState } from 'react'

// 사이드바 폭과 접기. 끌어서 바꾸고 다음에 열 때도 그대로 둔다.
//
// 테마·언어와 같은 레인(ui.json)에 남긴다. localStorage 가 아닌 이유는
// electron/ui/prefs.ts 에 적어 두었다 — 포장한 앱은 file:// 오리진이라 디스크에
// 쓰이지 않는다.
//
// **접어도 폭은 기억한다.** 접힌 상태를 폭 0 으로 저장하면 다시 펼 때 돌아갈 자리가
// 없어져 매번 기본값으로 리셋된다.

const MIN = 200
const MAX = 560
const DEFAULT = 280

export interface SidebarWidth {
  /** 지금 그릴 폭. 접혀 있으면 0 이다. */
  width: number
  /** 손잡이에 onMouseDown 으로 건다 */
  startDrag: (event: React.MouseEvent) => void
  dragging: boolean
  collapsed: boolean
  toggle: () => void
}

export function useSidebarWidth(): SidebarWidth {
  const [width, setWidth] = useState(load)
  const [collapsed, setCollapsed] = useState(loadCollapsed)
  const [dragging, setDragging] = useState(false)
  // 드래그 중 상태 갱신마다 리스너를 다시 걸지 않으려고 ref 로 최신 폭을 든다
  const latest = useRef(width)

  const startDrag = useCallback((event: React.MouseEvent) => {
    event.preventDefault()
    setDragging(true)
  }, [])

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current
      window.dev.setUiPref('sidebarCollapsed', next ? '1' : '0')
      return next
    })
  }, [])

  useEffect(() => {
    if (!dragging) return

    const onMove = (event: MouseEvent): void => {
      // 사이드바는 왼쪽에 붙어 있으므로 커서의 x 가 곧 폭이다
      const next = clamp(event.clientX)
      latest.current = next
      setWidth(next)
    }
    // 끄는 동안이 아니라 손을 뗄 때 한 번만 쓴다 — 픽셀마다 쓰면 디스크를 두들긴다
    const onUp = (): void => {
      setDragging(false)
      window.dev.setUiPref('sidebarWidth', String(latest.current))
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [dragging])

  // 접힌 채로는 끌 손잡이가 없다 — 접는 순간 드래그를 끊어 두지 않으면
  // 마우스를 떼는 자리에서 폭이 엉뚱하게 저장된다.
  useEffect(() => {
    if (collapsed) setDragging(false)
  }, [collapsed])

  return { width: collapsed ? 0 : width, startDrag, dragging, collapsed, toggle }
}

function clamp(value: number): number {
  return Math.max(MIN, Math.min(MAX, value))
}

/** 모르는 값은 기본값으로 돌린다 — ui.json 은 손으로 고칠 수 있는 파일이다. */
function load(): number {
  const raw = Number(window.dev.uiPrefs.sidebarWidth)
  return Number.isFinite(raw) && raw > 0 ? clamp(raw) : DEFAULT
}

function loadCollapsed(): boolean {
  return window.dev.uiPrefs.sidebarCollapsed === '1'
}
