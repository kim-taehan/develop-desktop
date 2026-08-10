import { useEffect, useRef, useState } from 'react'
import { DEFAULT_CLI, type CliKind } from '../shared/cli'
import type { UpdateStatus } from '../shared/ipc/types'
import type { DesktopState, ProjectRecord } from '../shared/projects/record'
import { BroadcastDialog } from './components/BroadcastDialog'
import { Launcher } from './components/Launcher'
import { ProjectPane } from './components/ProjectPane'
import { ProjectTabs } from './components/ProjectTabs'
import { SettingsDialog } from './components/SettingsDialog'
import { ToastStack } from './components/ToastStack'
import { imageExtOf, promptTextOf } from './state/dropText'
import { shortcutOf } from './state/shortcuts'
import { useShellDrawer } from './state/useShellDrawer'
import { useSidebarWidth } from './state/useSidebarWidth'
import { useTheme } from './state/useTheme'
import { useLang } from './state/useLang'
import { useToasts } from './state/useToasts'
import { tf } from '../shared/i18n/messages'

/**
 * 붙여넣은 파일의 경로.
 *
 * 디스크에 있는 파일이면 그 경로를 그대로 쓰고, 클립보드에만 있는 이미지(스크린샷)는
 * 임시 파일로 내려 그 경로를 준다 — CLI 는 경로로만 읽는다. 못 만들면 null.
 */
async function pathOfPasted(file: File): Promise<string | null> {
  const path = window.dev.pathForFile(file)
  if (path !== '') return path

  const bytes = new Uint8Array(await file.arrayBuffer())
  return window.dev.saveImage(bytes, imageExtOf(file.type))
}

/** 메인이 알려주기 전의 자리. 아직 아무것도 모른다는 뜻이다. */
const NO_UPDATE: UpdateStatus = {
  current: '',
  checking: false,
  checkedAt: 0,
  found: null,
  failure: null,
  install: { installable: false, phase: 'idle', version: null, percent: -1, error: null },
}

const EMPTY: DesktopState = {
  projects: [],
  openIds: [],
  activeId: null,
  defaultCli: DEFAULT_CLI,
  notifyEnabled: true,
  updateCheckEnabled: true,
  skipPermissions: false,
  mcpEnabled: false,
}

export function App(): React.ReactElement {
  // 목록·탭·즐겨찾기의 주인은 메인이다 — 여기서는 받은 것을 그린다
  const [state, setState] = useState<DesktopState>(EMPTY)
  // "+" 로 부른 런처. 이미 열린 화면을 덮는다.
  const [launcher, setLauncher] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [broadcast, setBroadcast] = useState(false)
  // 어느 프로젝트가 일하는 중인지. 메인이 출력 흐름을 보고 알려준다.
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const sidebar = useSidebarWidth()
  const drawer = useShellDrawer()
  const theme = useTheme()
  // 언어를 바꾸면 여기서부터 다시 그려지고, 그 렌더 패스의 t() 가 새 언어를 읽는다
  const lang = useLang()
  const toasts = useToasts()
  // 업데이트 확인의 주인은 메인이다 — 여기서는 받은 것을 그린다
  const [update, setUpdate] = useState<UpdateStatus>(NO_UPDATE)

  useEffect(() => {
    void window.dev.getState().then(setState)
    return window.dev.onState(setState)
  }, [])

  useEffect(() => {
    void window.dev.getUpdateStatus().then(setUpdate)
    return window.dev.onUpdateStatus(setUpdate)
  }, [])

  // 새 버전을 한 번만 가리킨다. 지속되는 자리는 설정이고, 이 토스트는 그리로 보내는
  // 이정표일 뿐이다 — 재렌더마다 다시 뜨지 않게 알린 버전을 붙들어 둔다.
  const toastedRef = useRef<string | null>(null)
  useEffect(() => {
    const version = update.found?.version
    if (version === undefined || toastedRef.current === version) return
    toastedRef.current = version
    toasts.show(tf('Version {0} is available — you can install it from Settings (⌘,)', version))
  }, [update.found, toasts])

  // 설정과 브로드캐스트는 앱 메뉴에서도 열린다 — 문이 둘이어도 여기 한 곳에서 켠다
  useEffect(() => window.dev.onOpenSettings(() => setSettings(true)), [])
  useEffect(() => window.dev.onOpenBroadcast(() => setBroadcast(true)), [])

  useEffect(() => {
    return window.dev.onActivity((projectId, working) => {
      setBusy((current) => {
        if (current.has(projectId) === working) return current
        const next = new Set(current)
        if (working) next.add(projectId)
        else next.delete(projectId)
        return next
      })
    })
  }, [])

  // 프로젝트가 열리면 런처는 할 일이 끝났다. 대화상자를 취소했으면 activeId 가
  // 그대로이므로 런처가 남는다 — 취소하고 다시 고를 수 있어야 한다.
  useEffect(() => {
    setLauncher(false)
    setFailure(null)
  }, [state.activeId])

  const open = state.openIds
    .map((id) => state.projects.find((project) => project.id === id))
    .filter((project): project is ProjectRecord => project !== undefined)
  const active = open.find((project) => project.id === state.activeId) ?? null

  // 프로젝트 이동 단축키. 열린 목록이 바뀌면 다시 건다 — 닫힌 탭으로 가면 안 된다.
  // 프로젝트 안의 단축키(파일 탭·찾기)는 ProjectPane 이 받는다.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const shortcut = shortcutOf(event)
      if (shortcut === null) return

      if (shortcut.kind === 'broadcast') {
        event.preventDefault()
        setBroadcast(true)
        return
      }

      // 사이드바는 프로젝트마다가 아니라 앱 전체가 하나를 공유한다 — 그래서 여기서 받는다
      if (shortcut.kind === 'sidebar-toggle') {
        event.preventDefault()
        sidebar.toggle()
        return
      }

      // 셸 칸도 같은 이유로 여기서 받는다. ⌘↓ 는 접혀 있으면 펴면서 내려간다 —
      // 그래서 여는 키가 따로 없다.
      if (shortcut.kind === 'drawer-focus') {
        event.preventDefault()
        drawer.goDown()
        return
      }
      if (shortcut.kind === 'main-focus') {
        event.preventDefault()
        drawer.goUp()
        return
      }

      const current = open.findIndex((project) => project.id === state.activeId)
      const target =
        shortcut.kind === 'project-at'
          ? open[shortcut.index]
          : shortcut.kind === 'project-next'
            ? open[(current + 1) % open.length]
            : shortcut.kind === 'project-prev'
              ? open[(current - 1 + open.length) % open.length]
              : undefined
      if (target === undefined) return

      // 자리가 비었을 때(⌘7 인데 탭이 3개)도 여기까지 오지 않는다 — 아무 일도 안 한다
      event.preventDefault()
      window.dev.activateProject(target.id)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, state.activeId, sidebar, drawer])

  // 창 어디에 떨어뜨리거나 붙여넣어도 보고 있는 프로젝트의 프롬프트로 간다.
  // 대화상자가 떠 있으면 받지 않는다 — 가려진 터미널로 보낼 일이 아니다.
  useEffect(() => {
    const projectId = state.activeId
    if (projectId === null || launcher || settings || broadcast) return

    const insert = (paths: readonly string[]): void => {
      const text = promptTextOf(paths.filter((path) => path !== ''))
      // 끌어다 놓은 경로는 claude 에게 준다 — 셸에 파일 이름만 떨어뜨릴 일은 없다
      if (text !== '') window.dev.sendInput(projectId, 'cli', text)
    }

    // 막지 않으면 drop 이 오지 않는다 (브라우저 기본값은 "받지 않음")
    const onDragOver = (event: DragEvent): void => event.preventDefault()

    const onDrop = (event: DragEvent): void => {
      const files = [...(event.dataTransfer?.files ?? [])]
      if (files.length === 0) return
      event.preventDefault()
      insert(files.map((file) => window.dev.pathForFile(file)))
    }

    // 글자 붙여넣기는 건드리지 않는다 — 파일이 왔을 때만 가로챈다
    const onPaste = (event: ClipboardEvent): void => {
      const files = [...(event.clipboardData?.files ?? [])]
      if (files.length === 0) return
      event.preventDefault()
      void Promise.all(files.map(pathOfPasted)).then((paths) =>
        insert(paths.filter((path): path is string => path !== null)),
      )
    }

    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
    }
  }, [state.activeId, launcher, settings, broadcast])

  // 못 연 사유(상한·사라진 폴더)는 런처에 남겨 둔다 — 여기가 다시 고르는 자리다
  const launcherProps = {
    projects: state.projects,
    defaultCli: state.defaultCli,
    failure,
    onPick: (cli: CliKind) => void window.dev.pickProject(cli).then(setFailure),
    onOpen: (path: string, cli: CliKind) => void window.dev.openProject(path, cli).then(setFailure),
    onDefaultCli: (cli: CliKind) => window.dev.setDefaultCli(cli),
  }

  if (active === null) return <Launcher {...launcherProps} />

  return (
    <div className="app">
      <ProjectTabs
        open={open}
        activeId={state.activeId}
        busy={busy}
        onActivate={(id) => window.dev.activateProject(id)}
        onClose={(id) => window.dev.closeProject(id)}
        onRename={(id, name) => window.dev.renameProject(id, name)}
        onAdd={() => setLauncher(true)}
      />

      <div className="body">
        {open.map((project) => (
          <ProjectPane
            key={project.id}
            project={project}
            active={project.id === state.activeId}
            sidebar={sidebar}
            drawer={drawer}
            theme={theme.choice}
            toasts={toasts}
          />
        ))}
      </div>

      {launcher && <Launcher {...launcherProps} onCancel={() => setLauncher(false)} />}

      {broadcast && (
        <BroadcastDialog
          open={open}
          busy={busy}
          onSend={(projectIds, text) => {
            // 각 pty 는 독립이라 한 번씩 보내면 된다. `\r` 이 CLI 의 전송 키다.
            for (const projectId of projectIds) {
              window.dev.sendInput(projectId, 'cli', `${text}\r`)
            }
            // 보낸 곳 대부분이 안 보는 탭이다 — 몇 군데 갔는지는 여기서만 알 수 있다
            toasts.show(tf('Sent to {0} projects', projectIds.length))
          }}
          onClose={() => setBroadcast(false)}
        />
      )}

      {settings && (
        <SettingsDialog
          notifyEnabled={state.notifyEnabled}
          defaultCli={state.defaultCli}
          skipPermissions={state.skipPermissions}
          mcpEnabled={state.mcpEnabled}
          theme={theme.choice}
          lang={lang.lang}
          update={update}
          updateCheckEnabled={state.updateCheckEnabled}
          onNotifyChange={(enabled) => window.dev.setNotifyEnabled(enabled)}
          onDefaultCliChange={(cli) => window.dev.setDefaultCli(cli)}
          onSkipPermissionsChange={(enabled) => window.dev.setSkipPermissions(enabled)}
          onMcpEnabledChange={(enabled) => window.dev.setMcpEnabled(enabled)}
          onThemeChange={theme.setChoice}
          onLangChange={lang.setLang}
          onUpdateCheckChange={(enabled) => window.dev.setUpdateCheckEnabled(enabled)}
          onCheckUpdate={() => window.dev.checkUpdate()}
          onDownloadUpdate={() => window.dev.openUpdateDownload()}
          onInstallUpdate={() => window.dev.installUpdate()}
          onRestartForUpdate={() => window.dev.restartForUpdate()}
          onClose={() => setSettings(false)}
        />
      )}

      <ToastStack toasts={toasts.toasts} onDismiss={toasts.dismiss} />
    </div>
  )
}
