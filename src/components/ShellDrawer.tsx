import type { ShellDrawer as DrawerState } from '../state/useShellDrawer'
import type { Theme } from '../state/useTheme'
import { Terminal } from './Terminal'
import { t } from '../../shared/i18n/messages'

// 본문 밑에 붙는 셸 칸. 로그가 흐르는 것을 보면서 위에서 claude 에 친다.
//
// **접혀도 내리지 않는다** — 숨기기만 한다. 내리면 셸이 죽고 그때까지 흘러간
// 출력이 통째로 사라진다. 위의 CLI 터미널과 같은 원칙이다.

interface Props {
  projectId: string
  /** 보고 있는 프로젝트인지. 숨은 프로젝트의 칸이 키를 가져가면 안 된다. */
  projectActive: boolean
  drawer: DrawerState
  theme: Theme
}

export function ShellDrawer({ projectId, projectActive, drawer, theme }: Props): React.ReactElement {
  return (
    <div
      className={`drawer${drawer.open ? '' : ' pane--off'}`}
      style={{ height: `${drawer.height}px` }}
    >
      {/* 1px 선은 정확히 겨냥하기 어렵다 — 띠는 얇게, hit 영역은 넓게 (사이드바와 같다) */}
      <div
        className={`drawer__grip${drawer.dragging ? ' drawer__grip--on' : ''}`}
        onMouseDown={drawer.startDrag}
        role="separator"
        aria-orientation="horizontal"
        aria-label={t('Resize the shell drawer')}
      />

      <div className="drawer__bar">
        <span className="drawer__title">{t('Shell')}</span>
        <span className="drawer__hint">{t('⌘↑ back to the main pane')}</span>
        <button
          type="button"
          className="drawer__close"
          onClick={drawer.close}
          title={t('Close the shell drawer')}
        >
          ⌄
        </button>
      </div>

      <div className="drawer__body">
        <Terminal
          projectId={projectId}
          kind="shell"
          active={projectActive && drawer.open && drawer.focus === 'drawer'}
          theme={theme}
        />
      </div>
    </div>
  )
}
