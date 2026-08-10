import { useState } from 'react'
import { tabCloseTargets } from '../state/tabCloseTargets'
import { useTabStripScroll } from '../state/useTabStripScroll'
import { isDirty, type ActiveTab, type OpenFile } from '../state/useOpenFiles'
import { TreeMenu } from './TreeMenu'
import { t } from '../../shared/i18n/messages'

// 본문 탭 — claude 화면이 기본이고 연 파일이 옆에 붙는다.
//
// 프로젝트 탭(최상위)과 다른 것이다. 이쪽은 **한 프로젝트 안에서** 무엇을 볼지 고른다.
//
// 탭이 넘치면 가로 스크롤바 대신 양 끝 화살표로 민다 (`useTabStripScroll`).
// 우클릭 메뉴는 **줄 바깥**에 그린다 — 줄 안에 두면 overflow 에 잘린다.

export interface MainTabsProps {
  files: OpenFile[]
  active: ActiveTab
  onSelect: (tab: ActiveTab) => void
  onClose: (path: string) => void
}

/** 우클릭한 자리와 대상 탭 */
interface Menu {
  x: number
  y: number
  path: string
}

export function MainTabs({ files, active, onSelect, onClose }: MainTabsProps): React.ReactElement {
  const [menu, setMenu] = useState<Menu | null>(null)
  // claude 탭까지 세어야 그것 하나만 남았을 때 화살표가 꺼진다
  const strip = useTabStripScroll(active, files.length + 1)

  const menuItems = (path: string): { label: string; onSelect: () => void; disabled: boolean; hint?: string }[] => {
    const targets = tabCloseTargets(files, path)
    return [
      { label: t('Close'), paths: targets.self },
      { label: t('Close others'), paths: targets.others },
      { label: t('Close to the left'), paths: targets.left },
      { label: t('Close to the right'), paths: targets.right },
    ].map((item) => ({
      label: item.label,
      disabled: item.paths.length === 0,
      // 몇 개가 닫히는지 미리 보여준다 — 되돌릴 수 없는 조작이다
      ...(item.paths.length > 1 ? { hint: String(item.paths.length) } : {}),
      onSelect: () => item.paths.forEach(onClose),
    }))
  }

  return (
    <div className="main-tabs">
      {strip.canLeft && (
        <button
          type="button"
          className="main-tabs__arrow"
          title={t('Scroll tabs left')}
          aria-label={t('Scroll tabs left')}
          onClick={() => strip.scrollBy(-1)}
        >
          ‹
        </button>
      )}

      <div className="main-tabs__strip" role="tablist" aria-label={t('Editor tabs')} ref={strip.ref}>
        {/* claude 탭은 파일이 없어도 늘 보인다 — 지금 무엇을 보고 있는지가 항상 드러나야 한다 */}
        <button
          type="button"
          role="tab"
          aria-selected={active === 'terminal'}
          className={`main-tab${active === 'terminal' ? ' main-tab--active' : ''}`}
          onClick={() => onSelect('terminal')}
        >
          claude
        </button>

        {files.map((file) => (
          <span
            key={file.path}
            className={`main-tab${active === file.path ? ' main-tab--active' : ''}`}
            title={file.path}
            onContextMenu={(event) => {
              event.preventDefault()
              setMenu({ x: event.clientX, y: event.clientY, path: file.path })
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={active === file.path}
              className="main-tab__label"
              onClick={() => onSelect(file.path)}
            >
              {isDirty(file) && (
                <span className="main-tab__dirty" title={t('Unsaved')} aria-label={t('Unsaved')}>
                  ●
                </span>
              )}
              {file.label ?? baseName(file.path)}
            </button>
            <button
              type="button"
              className="main-tab__close"
              title={t('Close')}
              onClick={() => onClose(file.path)}
            >
              ×
            </button>
          </span>
        ))}
      </div>

      {strip.canRight && (
        <button
          type="button"
          className="main-tabs__arrow"
          title={t('Scroll tabs right')}
          aria-label={t('Scroll tabs right')}
          onClick={() => strip.scrollBy(1)}
        >
          ›
        </button>
      )}

      {menu !== null && (
        <TreeMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu.path)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path
}
