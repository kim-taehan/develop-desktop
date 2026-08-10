import { useEffect, useRef, useState } from 'react'
import { t } from '../../shared/i18n/messages'

// 사이드바가 무엇을 보여줄지 고르는 선택기 (IntelliJ 의 "Project ⌄" 자리).
//
// 탭이 아니라 드롭다운인 이유는 앞으로 항목이 늘기 때문이다 —
// 좁은 사이드바에서 탭을 늘리면 글자가 먼저 잘린다.
//
// 꺾쇠는 **채워진 삼각형**이다. 트리가 쓰는 얇은 꺾쇠와 같은 모양을 쓰면
// 트리의 첫 줄처럼 보인다.

export type SidebarPanel = 'files' | 'git' | 'history'

export const PANEL_LABEL: Record<SidebarPanel, string> = {
  files: 'Project',
  git: 'Source control',
  history: 'Chat history',
}

/** 표시 순서. 기본값은 맨 앞이다. */
const PANELS: SidebarPanel[] = ['files', 'git', 'history']

export interface SidebarPanelSelectProps {
  panel: SidebarPanel
  onChange: (panel: SidebarPanel) => void
  /** 소스 관리 쪽에 바뀐 파일이 몇인가. 소스 관리 자리에만 붙는다. */
  changeCount: number
}

export function SidebarPanelSelect({
  panel,
  onChange,
  changeCount,
}: SidebarPanelSelectProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismissOnOutside(ref, () => setOpen(false), open)

  return (
    <div className="panel-select" ref={ref}>
      <button
        type="button"
        className="panel-select__toggle"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`panel-select__caret${open ? ' panel-select__caret--open' : ''}`} />
        {t(PANEL_LABEL[panel])}
        {/* 숫자는 소스 관리의 것이다 — 라벨이 '프로젝트'인데 붙으면 프로젝트 수로 읽힌다 */}
        {panel === 'git' && changeCount > 0 && (
          <span className="panel-select__count">{changeCount}</span>
        )}
      </button>

      {open && (
        <div className="panel-select__menu" role="listbox">
          {PANELS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              role="option"
              aria-selected={candidate === panel}
              className={`panel-select__item${
                candidate === panel ? ' panel-select__item--active' : ''
              }`}
              onClick={() => {
                onChange(candidate)
                setOpen(false)
              }}
            >
              {t(PANEL_LABEL[candidate])}
              {candidate === 'git' && changeCount > 0 && (
                <span className="panel-select__count">{changeCount}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** 바깥을 누르면 닫는다. 열려 있을 때만 듣는다. */
function useDismissOnOutside(
  ref: React.RefObject<HTMLElement | null>,
  onDismiss: () => void,
  active: boolean,
): void {
  useEffect(() => {
    if (!active) return

    const handler = (event: MouseEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) onDismiss()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onDismiss, active])
}
