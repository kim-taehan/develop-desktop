import { app, ipcMain, Notification, shell } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { releasesPageUrl } from '../../shared/update/release'
import { UpdateWatch } from '../update/watch'
import type { ProjectRegistry } from '../projects/registry'

// 새 버전 감시자와 그것을 여닫는 핸들러.
//
// 감시자를 만드는 자리와 켜고 끄는 핸들러를 한 파일에 둔다 — 설정만 저장하고
// 감시자에게 알리기를 빠뜨리면 껐는데도 계속 확인하는, 화면으로는 안 보이는 어긋남이 난다.
//
// 여기만 앱 **바깥**(GitHub 릴리스)을 본다. 프로젝트도 파일도 모른다.

/**
 * 업데이트 IPC 를 등록하고 감시자를 돌려준다 — 부른 쪽이 앱 메뉴의
 * 「업데이트 확인…」과 종료 정리에 그대로 쓴다.
 */
export function registerUpdateIpc(
  send: (channel: string, ...args: unknown[]) => void,
  registry: ProjectRegistry,
  pushState: () => void,
): UpdateWatch {
  /**
   * 새 버전 지켜보기. 알리기까지만 하고 **스스로 갈아 끼우지 않는다** —
   * 서명이 없는 앱을 우리가 임의로 바꿔치기하면 무엇이 도는지 아무도 모르게 된다.
   */
  const updates = new UpdateWatch(
    app.getVersion(),
    (status) => send(IPC.updateEvent, status),
    (found) => {
      if (!Notification.isSupported()) return
      const notification = new Notification({
        title: `새 버전 ${found.version}`,
        body: `눌러서 내려받기 — 지금은 ${app.getVersion()} 입니다`,
        silent: true,
      })
      notification.on('click', () => void shell.openExternal(found.assetUrl ?? found.notesUrl))
      notification.show()
    },
  )
  updates.start(registry.state().updateCheckEnabled)

  ipcMain.handle(IPC.updateStatus, () => updates.status())
  ipcMain.on(IPC.checkUpdate, () => void updates.checkNow())
  ipcMain.on(IPC.openUpdate, () => {
    const found = updates.status().found
    void shell.openExternal(found?.assetUrl ?? releasesPageUrl())
  })
  ipcMain.on(IPC.setUpdateCheckEnabled, (_event, enabled: unknown) => {
    registry.setUpdateCheckEnabled(enabled === true)
    updates.setEnabled(enabled === true)
    pushState()
  })

  return updates
}
