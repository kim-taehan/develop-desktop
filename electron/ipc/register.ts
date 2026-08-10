import type { BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { ProjectWatcher } from '../files/watcher'
import { describeView } from '../mcp/currentView'
import { openTargetOf } from '../mcp/openFile'
import { McpServer } from '../mcp/server'
import { registerViewIpc, type ViewStore } from './view'
import type { ProjectRegistry } from '../projects/registry'
import type { ActivityWatch } from '../pty/activity'
import type { PtySession } from '../pty/session'
import { registerFileIpc } from './files'
import { registerInspectIpc } from './inspect'
import { registerProjectIpc } from './projects'
import { registerTerminalIpc } from './terminal'
import { registerUpdateIpc } from './updates'

/** registerIpc 가 밖으로 내주는 것 */
export interface IpcHandle {
  /** 종료 시 호출한다 */
  dispose: () => void
  /**
   * 지금 한 번 확인한다. 앱 메뉴의 「업데이트 확인…」이 부른다 —
   * 렌더러를 거치면 창이 닫혀 있을 때 갈 곳이 없다.
   */
  checkUpdate: () => void
}

/**
 * IPC 핸들러를 등록하고, 밖에서 쓸 손잡이를 돌려준다.
 *
 * 프로젝트별 터미널은 메인이 쥔다. 탭을 바꿔도 다른 탭의 CLI 는 계속 돌아야
 * 하므로, 화면에 안 보인다고 터미널을 내리지 않는다.
 *
 * 핸들러 자체는 옆 파일들이 등록한다. 여기 남은 것은 **여러 도메인이 함께 쓰는
 * 상태**뿐이다 — 터미널·감시자·알림 자국은 한 벌만 있어야 하고, 그것을 만든 자리가
 * 곧 종료 시 정리하는 자리여야 새는 곳이 안 생긴다.
 */
export function registerIpc(
  getWindow: () => BrowserWindow | null,
  registry: ProjectRegistry,
): IpcHandle {
  // 키는 keyOf(projectId, kind) — 프로젝트 하나가 CLI 와 셸 둘을 쥔다
  const terminals = new Map<string, PtySession>()
  const watchers = new Map<string, ProjectWatcher>()
  const activity = new Map<string, ActivityWatch>()
  /** 프로젝트마다 무엇을 보고 있는지. 주인은 렌더러고 여기는 받아 두는 자리다. */
  const views: ViewStore = new Map()
  /**
   * 이미 알린 프로젝트. 그 탭을 한 번 보면 지운다.
   *
   * 알림이 하는 말은 "이 탭을 봐 달라" 다 — 보기 전까지 몇 번을 더 말해도 새 소식이
   * 없다. CLI 는 한 작업 안에서도 여러 번 멈추므로 이 못이 없으면 알림이 쌓인다.
   */
  const notified = new Set<string>()

  const send = (channel: string, ...args: unknown[]): void => {
    const window = getWindow()
    if (window && !window.isDestroyed()) window.webContents.send(channel, ...args)
  }

  /**
   * 열린 프로젝트만 감시한다.
   *
   * 목록이 바뀔 때마다 맞춰 준다 — 여는 자리마다 감시를 걸면 언젠가 한 군데를 빠뜨려
   * 감시가 남거나 없는 프로젝트가 생긴다.
   */
  const syncWatchers = (): void => {
    const open = new Set(registry.state().openIds)

    for (const [projectId, watcher] of watchers) {
      if (open.has(projectId)) continue
      watcher.dispose()
      watchers.delete(projectId)
    }

    for (const projectId of open) {
      if (watchers.has(projectId)) continue
      const path = registry.pathOf(projectId)
      if (path === undefined) continue
      watchers.set(projectId, new ProjectWatcher(path, () => send(IPC.filesEvent, projectId)))
    }
  }

  const pushState = (): void => {
    syncWatchers()
    // 닫은 프로젝트의 화면 상태는 남겨 둘 이유가 없다 — 감시자와 같은 규칙이다
    const open = new Set(registry.state().openIds)
    for (const projectId of views.keys()) {
      if (!open.has(projectId)) views.delete(projectId)
    }
    send(IPC.stateEvent, registry.state())
  }

  // 복원된 탭도 감시 대상이다 — 첫 pushState 를 기다리면 그때까지 트리가 안 따라온다
  syncWatchers()

  /** 프로젝트 루트를 찾는다. 모르는 프로젝트면 아무 파일도 건드리지 않는다. */
  const rootOf = (projectId: unknown): string | undefined =>
    typeof projectId === 'string' ? registry.pathOf(projectId) : undefined

  /**
   * claude 가 이 앱을 조작하는 문.
   *
   * 도구가 하는 일은 **화면에 알리는 것뿐**이다 — 파일을 직접 읽거나 고치지 않는다.
   * 프로젝트 신원은 서버가 URL 에서 읽어 여기로 넘겨주므로, 어느 탭의 CLI 인지는
   * 요청이 스스로 주장하는 것이 아니라 우리가 띄울 때 정해 준 주소로 정해진다.
   */
  const mcp = new McpServer(async (projectId, name, args) => {
    const root = rootOf(projectId)
    if (root === undefined) throw new Error('닫힌 프로젝트입니다')

    if (name === 'current_view') {
      return describeView({
        view: views.get(projectId),
        focused: registry.state().activeId === projectId,
      })
    }

    if (name !== 'open_file') throw new Error(`모르는 도구입니다: ${name}`)

    const target = await openTargetOf(root, args)
    send(IPC.openFileEvent, projectId, target.path, target.line)
    return `${target.path} 을(를) 화면에 열었습니다`
  })

  /** 설정을 따라 서버를 켜고 끈다. 끄면 듣던 포트가 닫힌다. */
  const applyMcp = (enabled: boolean): void => {
    if (enabled) void mcp.start()
    else void mcp.stop()
  }
  applyMcp(registry.state().mcpEnabled)

  const updates = registerUpdateIpc(send, registry, pushState)
  registerProjectIpc({ getWindow, registry, pushState, notified, terminals, applyMcp })
  registerFileIpc(getWindow, rootOf)
  registerViewIpc(views)
  registerInspectIpc(registry, rootOf)
  registerTerminalIpc({
    getWindow,
    registry,
    send,
    pushState,
    notified,
    terminals,
    activity,
    mcpAddress: () => mcp.address(),
  })

  return {
    checkUpdate: () => void updates.checkNow(),
    dispose: () => {
      updates.dispose()
      void mcp.stop()
      for (const watch of activity.values()) watch.dispose()
      activity.clear()
      for (const terminal of terminals.values()) terminal.dispose()
      terminals.clear()
      for (const watcher of watchers.values()) watcher.dispose()
      watchers.clear()
    },
  }
}
