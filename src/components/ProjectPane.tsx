import { useEffect, useMemo, useRef, useState } from 'react'
import type { ProjectRecord } from '../../shared/projects/record'
import { openTargetOf } from '../state/externalOpen'
import { buildBadges } from '../state/gitBadge'
import { shortcutOf } from '../state/shortcuts'
import { tabNavigation } from '../state/tabCycle'
import type { SidebarWidth } from '../state/useSidebarWidth'
import type { ShellDrawer as ShellDrawerState } from '../state/useShellDrawer'
import type { Theme } from '../state/useTheme'
import type { ToastApi } from '../state/useToasts'
import { useMouseGesture } from '../state/useMouseGesture'
import { useOpenFiles } from '../state/useOpenFiles'
import { useReportView } from '../state/useReportView'
import { useGitState } from '../state/useGitState'
import { DiffView } from './DiffView'
import { FileTree } from './FileTree'
import { GitPanel } from './GitPanel'
import { HistoryList } from './HistoryList'
import { FileViewer } from './FileViewer'
import { GestureTrail } from './GestureTrail'
import { MainTabs } from './MainTabs'
import { QuickOpen } from './QuickOpen'
import { SearchPanel } from './SearchPanel'
import { ShellDrawer } from './ShellDrawer'
import { SidebarPanelSelect, type SidebarPanel } from './SidebarPanelSelect'
import { Terminal } from './Terminal'
import { t, tf } from '../../shared/i18n/messages'

// 프로젝트 하나의 화면 전부 — 트리·claude·파일 탭.
//
// 프로젝트마다 이 컴포넌트가 따로 살아 있다. 안 보이는 동안에도 **내리지 않는다** —
// 내리면 그 프로젝트의 claude 세션이 끊기고 열어 둔 파일 탭도 사라진다.

export interface ProjectPaneProps {
  project: ProjectRecord
  active: boolean
  /** 폭은 앱 전체가 하나를 공유한다 — 프로젝트마다 다르면 탭을 옮길 때 화면이 흔들린다 */
  sidebar: SidebarWidth
  /** 셸 칸도 같은 이유로 앱 전체가 하나다. 칸 자체는 프로젝트마다 그려진다. */
  drawer: ShellDrawerState
  /** 터미널은 CSS 를 안 쓴다 — 색을 직접 받아야 테마를 따라간다 */
  theme: Theme
  /** 앱 밖에서 일어난 일(기본 앱으로 열기)만 여기로 알린다 */
  toasts: ToastApi
}

type Palette = 'none' | 'files' | 'search'

export function ProjectPane({
  project,
  active,
  sidebar,
  drawer,
  theme,
  toasts,
}: ProjectPaneProps): React.ReactElement {
  const files = useOpenFiles(project.id)
  const [palette, setPalette] = useState<Palette>('none')
  const [panel, setPanel] = useState<SidebarPanel>('files')
  // 고른 대화. 바뀌면 Terminal 이 새로 서면서 그 대화로 claude 를 띄운다.
  const [resumeId, setResumeId] = useState<string | undefined>(undefined)
  // 안 보는 패널 때문에 git 을 계속 돌리지 않는다. 다만 개수는 선택기에 늘 보여야 하므로
  // 보고 있는 프로젝트라면 켜 둔다.
  const git = useGitState(project.id, active)
  // 무엇을 보고 있는지 메인에 알린다 — MCP 의 current_view 가 이걸 읽는다
  useReportView(project.id, files)
  const nav = tabNavigation(files)
  // nav 는 렌더마다 새로 만들어진다. 리스너가 늘 최신 것을 부르도록 한 겹 둔다.
  const navRef = useRef(nav)
  navRef.current = nav

  // 우클릭 제스처: ㄴ = 탭 닫기, ←·→ = 본문 탭 순환.
  // claude 탭에서 ㄴ 은 닫을 것이 없어 조용히 무시된다 — 창을 닫지 않는다.
  const gesture = useMouseGesture((kind) => {
    if (kind === 'L') nav.closeActive()
    else if (kind === 'swipe-right') nav.next()
    else nav.prev()
  })

  // 단축키는 보고 있는 프로젝트에만 듣는다 — 안 그러면 숨은 탭에서도 창이 열린다.
  // 터미널에 포커스가 있어도 듣는다 (Terminal 이 같은 판정으로 xterm 을 비껴 보낸다).
  useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent): void => {
      const shortcut = shortcutOf(event)
      if (shortcut === null) return

      // 프로젝트 이동은 App 이 받는다 — 여기는 이 프로젝트 안의 일만 한다
      if (shortcut.kind === 'files' || shortcut.kind === 'search') {
        event.preventDefault()
        setPalette(shortcut.kind)
      }
      if (shortcut.kind === 'tab-next' || shortcut.kind === 'tab-prev') {
        event.preventDefault()
        if (shortcut.kind === 'tab-next') navRef.current.next()
        else navRef.current.prev()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active])

  /** 파일 경로를 claude 입력줄에 넣는다 — 셸이 아니라 늘 CLI 다 */
  const mention = (path: string): void => {
    window.dev.sendInput(project.id, 'cli', `@${path} `)
  }

  /**
   * 파일을 여는 유일한 문. 뷰어가 다루지 못하는 것(PDF·이미지·압축)은 앱 밖으로 넘긴다 —
   * 트리에서 눌렀는데 "텍스트 파일이 아닙니다" 만 뜨면 열 방법 자체가 없다.
   *
   * **결과가 앱 밖에서 일어나므로 알림을 띄운다.** 다른 앱이 뒤에서 뜨거나 아예
   * 안 뜨면 방금 누른 것이 먹혔는지 알 길이 없다.
   *
   * `line` 은 검색 결과에서만 온다. 앱 밖으로 넘기는 파일에는 쓸 데가 없다 —
   * 어느 줄로 갈지는 그 앱이 정한다.
   */
  const openPath = (path: string, line?: number): void => {
    const target = openTargetOf(path)
    if (target === 'viewer') {
      files.open(path, line)
      return
    }

    const name = path.split('/').pop() ?? path
    const done = target === 'external' ? window.dev.openExternal : window.dev.revealEntry
    void done(project.id, path).then((ok) => {
      if (!ok) toasts.show(tf('Could not open {0}', name), 'error')
      else if (target === 'reveal') toasts.show(tf('Revealed {0} in the file manager', name))
      else toasts.show(tf('Opened {0} in its default app', name))
    })
  }

  // openPath 는 렌더마다 새로 만들어진다. 리스너가 늘 최신 것을 부르도록 한 겹 둔다.
  const openRef = useRef(openPath)
  openRef.current = openPath

  /**
   * MCP 도구가 연 파일. 여는 길은 트리·검색과 같은 문(openPath)을 쓴다 —
   * 뷰어가 못 여는 파일을 밖으로 넘기는 판단이 두 벌이 되지 않게.
   *
   * **보고 있는 탭으로 옮기지 않는다.** 뒤에서 도는 CLI 가 화면을 낚아채면
   * 지금 하던 일이 끊긴다. 그 프로젝트로 가면 열려 있다.
   */
  useEffect(() => {
    return window.dev.onOpenFile((projectId, path, line) => {
      if (projectId !== project.id) return
      openRef.current(path, line)
    })
  }, [project.id])

  // 트리는 git 상태가 바뀔 때만 다시 만든다 — 렌더마다 새 Map 을 만들면 트리 전체가 다시 그려진다
  const badges = useMemo(() => buildBadges(git.state), [git.state])

  const shown = files.files.find((file) => file.path === files.active)

  return (
    <div className={`pane${active ? '' : ' pane--off'}`}>
      {/* 접히면 자리를 비우는 게 아니라 아예 안 그린다 — 폭 0 짜리 빈 칸이 남으면
          트리가 계속 살아 있어 감시와 재렌더가 그대로 돈다 */}
      {!sidebar.collapsed && (
      <aside className="sidebar" style={{ width: `${sidebar.width}px` }}>
        <div className="sidebar__head">
          <SidebarPanelSelect
            panel={panel}
            onChange={setPanel}
            changeCount={git.state.files.length}
          />

          {/* 별은 여기 하나뿐이다 — 여러 군데 두면 어느 것이 진짜인지 모른다 */}
          <button
            type="button"
            className={`star${project.favorite ? ' star--on' : ''}`}
            onClick={() => window.dev.toggleFavorite(project.id)}
            title={project.favorite ? t('Remove from favorites') : t('Add to favorites')}
            aria-pressed={project.favorite}
          >
            {project.favorite ? '★' : '☆'}
          </button>
        </div>

        <div className="sidebar__body">
          {/* 트리는 내리지 않는다 — 펼쳐 둔 자리를 잃는다 */}
          <div className={panel === 'files' ? '' : 'pane--off'}>
            <FileTree
              projectId={project.id}
              onOpenFile={openPath}
              onPickFile={mention}
              badges={badges}
            />
          </div>
          {panel === 'git' && (
            <GitPanel
              state={git.state}
              loading={git.loading}
              onRefresh={git.refresh}
              onOpen={(file) => files.openDiff(file.path, file.status === 'untracked')}
            />
          )}
          {panel === 'history' && (
            <HistoryList
              projectId={project.id}
              available={project.cli === 'claude'}
              onResume={(sessionId) => {
                setResumeId(sessionId)
                files.select('terminal')
              }}
            />
          )}
        </div>

        {/* 경로는 발치에 둔다 — 늘 보이되 트리를 밀어내지 않는다 */}
        <div className="sidebar__foot" title={project.path}>
          {project.path}
        </div>
      </aside>
      )}

      {/* 1px 선은 정확히 겨냥하기 어렵다 — 띠는 얇게, hit 영역은 넓게.
          접혔을 때는 끌 대상이 없으므로 손잡이도 없앤다 (⌘B 로 되돌린다) */}
      {!sidebar.collapsed && (
        <div
          className={`resizer${sidebar.dragging ? ' resizer--on' : ''}`}
          style={{ left: `${sidebar.width}px` }}
          onMouseDown={sidebar.startDrag}
          role="separator"
          aria-orientation="vertical"
          aria-label={t('Resize sidebar')}
        />
      )}

      {/* 제스처는 본문에서만 그린다 — 트리에서 우클릭 드래그를 할 일이 없다 */}
      <main className="main" {...gesture.handlers}>
        <MainTabs
          files={files.files}
          active={files.active}
          onSelect={files.select}
          onClose={files.close}
        />

        {files.error !== null && <div className="main__error">{files.error}</div>}

        {/* 파일을 보는 동안에도 터미널은 살아 있어야 한다 — 내리면 claude 가 죽는다 */}
        <div className={`main__body${files.active === 'terminal' ? '' : ' pane--off'}`}>
          {/* CLI 나 고른 대화가 바뀌면 key 가 바뀌어 터미널이 새로 선다 — 그때 termStart 가
              옛 pty 를 정리하고 새로 띄운다 */}
          <Terminal
            key={`${project.id}:${project.cli}:${resumeId ?? ''}`}
            projectId={project.id}
            kind="cli"
            // 셸 칸에 내려가 있는 동안에는 위가 키를 도로 가져가지 않는다
            active={active && files.active === 'terminal' && drawer.focus === 'main'}
            resumeId={resumeId}
            theme={theme}
          />
        </div>

        {shown !== undefined && (
          <div className="main__body">
            {/* diff 인지 파일인지는 rows 가 있는지로 가른다 — 식별자 접두사로 판단하면
                탭 이름 규칙이 바뀔 때마다 여기가 같이 깨진다 */}
            {shown.rows !== undefined ? (
              shown.error !== undefined ? (
                <div className="viewer__note">{shown.error}</div>
              ) : shown.rows.length === 0 ? (
                <div className="viewer__note">{t('No changes to show')}</div>
              ) : (
                <DiffView rows={shown.rows} />
              )
            ) : (
              <FileViewer file={shown} onEdit={files.edit} onFlush={files.flush} />
            )}
          </div>
        )}
        {/* 한 번도 편 적 없으면 아예 만들지 않는다 — 열어 본 적 없는 프로젝트마다 셸이
            하나씩 도는 것은 낭비다. 한 번 서면 접어도 내리지 않는다 (안에서 숨긴다). */}
        {drawer.everOpened && (
          <ShellDrawer
            projectId={project.id}
            projectActive={active}
            drawer={drawer}
            theme={theme}
          />
        )}
      </main>

      {/* 보고 있는 탭의 궤적만 그린다 — 숨은 프로젝트의 오버레이가 겹치면 안 된다 */}
      {active && <GestureTrail gesture={gesture} />}

      {palette === 'files' && (
        <QuickOpen
          projectId={project.id}
          onOpen={openPath}
          onClose={() => setPalette('none')}
        />
      )}
      {palette === 'search' && (
        <SearchPanel
          projectId={project.id}
          onOpen={openPath}
          onClose={() => setPalette('none')}
        />
      )}
    </div>
  )
}
