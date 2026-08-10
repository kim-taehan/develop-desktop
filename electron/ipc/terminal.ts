import { BrowserWindow, ipcMain, Notification } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import type { ProjectRegistry } from '../projects/registry'
import type { McpAddress } from '../mcp/server'
import { ActivityWatch } from '../pty/activity'
import { launchArgs } from '../pty/args'
import type { PtySession } from '../pty/session'
import { ShellTerminal } from '../pty/shell'
import { CliTerminal } from '../pty/terminal'
import type { PtyKind } from '../../shared/ipc/types'
import { t } from '../../shared/i18n/messages'

/**
 * pty 하나를 가리키는 키. **메인 안에서만 쓴다.**
 *
 * 렌더러가 이 문자열을 만들지 않게 한다 — 규칙이 두 프로세스에 걸치면 한쪽만
 * 바뀌었을 때 조용히 어긋난다.
 */
export function keyOf(projectId: string, kind: PtyKind): string {
  return `${projectId}:${kind}`
}

// 프로젝트별 터미널의 **수명**을 쥐는 자리.
//
// pty 하나에 감시자 하나가 짝으로 붙고, 죽은 pty 의 뒤늦은 data·exit 가 새 pty 것처럼
// 새지 않도록 "지금 내 차례인가" 를 세 콜백에서 확인한다. 완료 알림도 여기 함께 둔다 —
// 알림을 낼지 말지는 그 감시자가 방금 본 것으로 정해지므로, 떼어 놓으면 판단에 쓰는
// 상태(activity·notified)만 두 파일에 걸쳐 흩어지고 짝은 그대로 남는다.
//
// 프로젝트 하나가 pty 를 둘 쥔다: 고른 CLI 와 로그를 보는 셸. **합치는 키는 여기서만
// 만든다** — 렌더러는 projectId 와 kind 를 따로 넘긴다. 감시자와 완료 알림은 CLI 에만
// 붙는다. 셸이 바쁜 것은 알릴 일이 아니다.

interface TerminalDeps {
  getWindow: () => BrowserWindow | null
  registry: ProjectRegistry
  send: (channel: string, ...args: unknown[]) => void
  pushState: () => void
  /** 이미 알린 프로젝트. 그 탭을 한 번 보면 프로젝트 쪽 핸들러가 지운다. */
  notified: Set<string>
  /** 키는 keyOf(projectId, kind) 다 — projectId 하나로 찾으면 안 된다 */
  terminals: Map<string, PtySession>
  /** CLI 에만 붙는다. 키는 projectId 그대로다. */
  activity: Map<string, ActivityWatch>
  /** MCP 서버 주소. 설정이 꺼져 있으면 null 이다. */
  mcpAddress: () => McpAddress | null
}

export function registerTerminalIpc({
  getWindow,
  registry,
  send,
  pushState,
  notified,
  terminals,
  activity,
  mcpAddress,
}: TerminalDeps): void {
  /**
   * 안 보는 탭의 작업이 끝났을 때만 알린다.
   *
   * 보고 있는 탭은 화면에 이미 다 나와 있다 — 그것까지 알리면 알림이 소음이 된다.
   * 누르면 그 프로젝트로 옮겨 준다.
   */
  /**
   * 아직 안 사라진 알림. 누를 때까지 붙들어 둔다.
   *
   * 지역 변수로만 두면 show() 뒤 참조가 없어 GC 가 가져간다 — 배너는 알림 센터에
   * 한참 남으므로 그 사이 수거되면 눌러도 click 이 오지 않는다. 그때도 macOS 가
   * 앱은 앞으로 끌어와서, 창만 뜨고 탭은 그대로인 모습으로 보인다.
   */
  const pending = new Set<Notification>()

  const notifyFinished = (projectId: string): void => {
    const state = registry.state()
    if (!state.notifyEnabled) return
    if (state.activeId === projectId) return
    if (notified.has(projectId)) return

    const project = state.projects.find((candidate) => candidate.id === projectId)
    if (project === undefined || !Notification.isSupported()) return
    notified.add(projectId)

    const notification = new Notification({
      title: project.name,
      body: t('Looks like the work is done'),
      silent: false,
    })
    pending.add(notification)
    const forget = (): void => {
      pending.delete(notification)
    }
    notification.on('close', forget)
    notification.on('failed', forget)
    notification.on('click', () => {
      forget()
      const window = getWindow()
      if (window && !window.isDestroyed()) {
        if (window.isMinimized()) window.restore()
        window.focus()
      }
      notified.delete(projectId)
      registry.activate(projectId)
      pushState()
    })
    notification.show()
  }

  ipcMain.handle(
    IPC.termStart,
    (
      _event,
      projectId: unknown,
      kind: unknown,
      cols: unknown,
      rows: unknown,
      resumeId: unknown,
    ): string | null => {
      if (typeof projectId !== 'string') return null
      if (kind !== 'cli' && kind !== 'shell') return null
      const path = registry.pathOf(projectId)
      if (path === undefined) return null

      const key = keyOf(projectId, kind)
      const width = typeof cols === 'number' ? cols : 80
      const height = typeof rows === 'number' ? rows : 24

      terminals.get(key)?.dispose()
      terminals.delete(key)

      // 셸은 붙는 것이 없다 — 감시자도 완료 알림도 이어 열 대화도 CLI 것이다.
      if (kind === 'shell') {
        try {
          const shell: PtySession = new ShellTerminal(path, width, height, {
            onData: (chunk) => {
              if (terminals.get(key) !== shell) return
              send(IPC.termData, projectId, kind, chunk)
            },
            onExit: (code) => {
              if (terminals.get(key) !== shell) return
              terminals.delete(key)
              send(IPC.termExit, projectId, kind, code)
            },
          })
          terminals.set(key, shell)
          return null
        } catch (error) {
          return error instanceof Error ? error.message : String(error)
        }
      }

      const cli = registry.cliOf(projectId)
      if (cli === undefined) return null

      activity.get(projectId)?.dispose()

      // 이 터미널이 일하는 중인지 본다. 화면의 점과 완료 알림에만 쓴다.
      //
      // 자기 차례인지는 pty 가 아니라 **이 감시자**로 확인한다 — pty 는 아래에서
      // 만들어지므로 여기서는 아직 없다. 새 터미널이 서면 이 자리가 교체되므로
      // 죽은 감시자의 뒤늦은 알림이 새 터미널 것처럼 새지 않는다.
      const watch = new ActivityWatch({
        onBusyChange: (busy) => {
          if (activity.get(projectId) === watch) send(IPC.termActivity, projectId, busy)
        },
        onFinished: () => {
          if (activity.get(projectId) === watch) notifyFinished(projectId)
        },
      })
      activity.set(projectId, watch)

      try {
        // 죽인 pty 의 exit·data 는 새 pty 를 만든 "뒤에" 도착한다. 자기 차례인지 확인하지
        // 않으면 옛 pty 의 exit 가 살아 있는 터미널을 지워 입력이 사라진다.
        // 지금 켜져 있는 값으로 띄운다 — 돌고 있는 CLI 의 인자는 나중에 못 바꾼다
        const address = mcpAddress()
        const args = launchArgs(cli, {
          resumeId: typeof resumeId === 'string' ? resumeId : undefined,
          skipPermissions: registry.state().skipPermissions,
          mcp: address === null ? undefined : { ...address, projectId },
        })

        const started: CliTerminal = new CliTerminal(cli, path, width, height, args, {
          onData: (chunk) => {
            if (terminals.get(key) !== started) return
            watch.saw(chunk)
            send(IPC.termData, projectId, kind, chunk)
          },
          onExit: (code) => {
            if (terminals.get(key) !== started) return
            terminals.delete(key)
            watch.dispose()
            send(IPC.termActivity, projectId, false)
            send(IPC.termExit, projectId, kind, code)
          },
        })
        terminals.set(key, started)
        return null
      } catch (error) {
        // 못 찾은 CLI·못 띄운 pty. 던지면 렌더러에서 조용히 사라지고 빈 터미널만 남는다.
        return error instanceof Error ? error.message : String(error)
      }
    },
  )

  ipcMain.on(IPC.termInput, (_event, projectId: unknown, kind: unknown, data: unknown) => {
    if (typeof projectId !== 'string' || typeof data !== 'string') return
    if (kind !== 'cli' && kind !== 'shell') return
    terminals.get(keyOf(projectId, kind))?.write(data)
  })

  ipcMain.on(
    IPC.termResize,
    (_event, projectId: unknown, kind: unknown, cols: unknown, rows: unknown) => {
      if (typeof projectId !== 'string') return
      if (kind !== 'cli' && kind !== 'shell') return
      if (typeof cols !== 'number' || typeof rows !== 'number') return
      terminals.get(keyOf(projectId, kind))?.resize(cols, rows)
    },
  )
}
