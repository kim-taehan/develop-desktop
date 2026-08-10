import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { toCliKind, type CliKind } from '../../shared/cli'
import type { ProjectRegistry } from '../projects/registry'
import type { PtySession } from '../pty/session'
import { keyOf } from './terminal'
import { t } from '../../shared/i18n/messages'

// 프로젝트 목록과 설정을 **바꾸는** 핸들러들.
//
// 한 파일로 묶은 것은 도메인이 아니라 규칙이 같아서다: 전부 registry 를 고치고
// 마지막에 pushState 로 끝난다. 흩어 두면 어느 한 자리에서 pushState 를 빠뜨려
// 화면만 옛 상태로 남는다 — 그 어긋남은 다음 조작 전까지 보이지 않는다.

interface ProjectDeps {
  getWindow: () => BrowserWindow | null
  registry: ProjectRegistry
  /** 감시자를 맞추고 새 상태를 렌더러에 보낸다 */
  pushState: () => void
  /** 이미 알린 프로젝트. 탭을 보거나 닫으면 지운다 — 알림 쪽과 함께 쓰는 자리다. */
  notified: Set<string>
  /** 닫을 때 그 프로젝트의 CLI 도 내린다 */
  /** 키는 keyOf(projectId, kind) 다 */
  terminals: Map<string, PtySession>
  /** MCP 서버를 켜고 끈다 — 설정만 저장하면 포트가 열린 채로 남는다 */
  applyMcp: (enabled: boolean) => void
}

export function registerProjectIpc({
  getWindow,
  registry,
  pushState,
  notified,
  terminals,
  applyMcp,
}: ProjectDeps): void {
  ipcMain.handle(IPC.getState, () => registry.state())

  /** 여는 자리에서 고른 CLI. 안 왔거나 모르는 값이면 기본값으로 연다. */
  const chosenCli = (value: unknown): CliKind =>
    toCliKind(value) ?? registry.state().defaultCli

  ipcMain.handle(IPC.pickProject, async (_event, cli: unknown): Promise<string | null> => {
    const window = getWindow()
    const options = {
      properties: ['openDirectory' as const, 'createDirectory' as const],
      title: t('Choose a working folder'),
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)

    const picked = result.filePaths[0]
    // 취소는 실패가 아니다 — 알릴 것이 없다
    if (result.canceled || picked === undefined) return null

    const failure = registry.open(picked, Date.now(), chosenCli(cli))
    pushState()
    return failure
  })

  ipcMain.handle(IPC.openProject, (_event, path: unknown, cli: unknown): string | null => {
    if (typeof path !== 'string') return null
    const failure = registry.open(path, Date.now(), chosenCli(cli))
    pushState()
    return failure
  })

  ipcMain.on(IPC.setDefaultCli, (_event, cli: unknown) => {
    const kind = toCliKind(cli)
    if (kind === null) return
    registry.setDefaultCli(kind)
    pushState()
  })

  ipcMain.on(IPC.setNotifyEnabled, (_event, enabled: unknown) => {
    registry.setNotifyEnabled(enabled === true)
    pushState()
  })

  ipcMain.on(IPC.setSkipPermissions, (_event, enabled: unknown) => {
    registry.setSkipPermissions(enabled === true)
    pushState()
  })

  ipcMain.on(IPC.setMcpEnabled, (_event, enabled: unknown) => {
    registry.setMcpEnabled(enabled === true)
    // 저장과 서버를 한 자리에서 함께 움직인다 — 떼어 놓으면 껐는데 포트는 열려 있는,
    // 화면으로는 안 보이는 어긋남이 난다
    applyMcp(enabled === true)
    pushState()
  })

  ipcMain.on(IPC.activateProject, (_event, projectId: unknown) => {
    if (typeof projectId !== 'string') return
    // 봤으니 다음 완료는 다시 알려도 된다
    notified.delete(projectId)
    registry.activate(projectId)
    pushState()
  })

  ipcMain.on(IPC.closeProject, (_event, projectId: unknown) => {
    if (typeof projectId !== 'string') return
    notified.delete(projectId)
    // 프로젝트 하나가 pty 를 둘 쥔다 — 한쪽만 정리하면 닫은 프로젝트의 셸이 살아남는다
    for (const kind of ['cli', 'shell'] as const) {
      const key = keyOf(projectId, kind)
      terminals.get(key)?.dispose()
      terminals.delete(key)
    }
    registry.close(projectId)
    // 감시는 pushState 안의 syncWatchers 가 닫는다 — 닫는 자리가 둘이면 어긋난다
    pushState()
  })

  ipcMain.on(IPC.toggleFavorite, (_event, projectId: unknown) => {
    if (typeof projectId !== 'string') return
    registry.toggleFavorite(projectId)
    pushState()
  })

  ipcMain.on(IPC.renameProject, (_event, projectId: unknown, name: unknown) => {
    if (typeof projectId !== 'string' || typeof name !== 'string') return
    registry.rename(projectId, name)
    pushState()
  })
}
