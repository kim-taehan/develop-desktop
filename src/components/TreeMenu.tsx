import { useEffect, useRef } from 'react'

// 트리에서 우클릭했을 때 뜨는 메뉴.
//
// 행에 버튼을 늘어놓지 않는 이유는 사이드바가 좁아서다 — 버튼 셋이면 파일 이름이
// 먼저 잘린다. 우클릭은 본문(제스처)에서만 쓰고 있어 여기서는 비어 있다.

export interface TreeMenuItem {
  label: string
  onSelect: () => void
  /** 되돌리기 어려운 것 — 빨갛게 그린다 */
  danger?: boolean
  /**
   * 지금 할 수 없는 것. **감추지 않고 잠근다** — 항목이 자리를 옮겨 다니면
   * 매번 어디를 눌러야 하는지 다시 읽어야 한다.
   */
  disabled?: boolean
  /** 오른쪽 끝에 흐리게 붙는 한 마디 (몇 개가 닫히는지 등) */
  hint?: string
}

export interface TreeMenuProps {
  x: number
  y: number
  items: TreeMenuItem[]
  onClose: () => void
}

export function TreeMenu({ x, y, items, onClose }: TreeMenuProps): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dismiss = (event: MouseEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', dismiss)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div className="tree-menu" style={{ left: x, top: y }} ref={ref} role="menu">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          className={`tree-menu__item${item.danger === true ? ' tree-menu__item--danger' : ''}`}
          disabled={item.disabled === true}
          onClick={() => {
            item.onSelect()
            onClose()
          }}
        >
          {item.label}
          {item.hint !== undefined && <span className="tree-menu__hint">{item.hint}</span>}
        </button>
      ))}
    </div>
  )
}
