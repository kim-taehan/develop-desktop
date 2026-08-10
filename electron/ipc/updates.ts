import { app, ipcMain, Notification, shell } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { releasesPageUrl } from '../../shared/update/release'
import { UpdateInstaller } from '../update/install'
import { UpdateWatch } from '../update/watch'
import type { UpdateStatus } from '../../shared/ipc/types'
import type { ProjectRegistry } from '../projects/registry'
import { tf } from '../../shared/i18n/messages'

// 새 버전 감시자와 그것을 여닫는 핸들러.
//
// 감시자를 만드는 자리와 켜고 끄는 핸들러를 한 파일에 둔다 — 설정만 저장하고
// 감시자에게 알리기를 빠뜨리면 껐는데도 계속 확인하는, 화면으로는 안 보이는 어긋남이 난다.
//
// 여기만 앱 **바깥**(GitHub 릴리스)을 본다. 프로젝트도 파일도 모른다.

/** 부른 쪽이 앱 메뉴와 종료 정리에 쓰는 손잡이 */
export interface UpdateHandle {
  /** 지금 한 번 확인 */
  checkNow(): Promise<void>
  /** 종료 정리. 「나중에」로 미뤄 둔 교체가 있으면 이때 조용히 갈아 끼운다. */
  dispose(): void
}

/**
 * 업데이트 IPC 를 등록하고 손잡이를 돌려준다.
 *
 * **확인과 설치는 주인이 다르다** — 확인은 저절로 돌고, 설치는 사용자가 누르지 않으면
 * 움직이지 않는다. 그래서 두 상태를 따로 두고 렌더러에 나갈 때만 합친다. 나가는 길은
 * updateEvent 하나뿐이다 — 두 길이면 어느 쪽이 최신인지 다툰다.
 */
export function registerUpdateIpc(
  send: (channel: string, ...args: unknown[]) => void,
  registry: ProjectRegistry,
  pushState: () => void,
): UpdateHandle {
  /**
   * 새 버전 지켜보기. **알리기까지만 한다** — 받는 것도 갈아 끼우는 것도 installer 의
   * 몫이고, 그것은 사용자가 누를 때만 움직인다.
   */
  const watch = new UpdateWatch(
    app.getVersion(),
    () => push(),
    (found) => {
      if (!Notification.isSupported()) return
      const notification = new Notification({
        title: tf('Version {0}', found.version),
        body: tf('Click to install — you are on {0}', app.getVersion()),
        silent: true,
      })
      // 스스로 설치할 수 있는 자리에서는 **브라우저로 보내지 않는다.** 브라우저로 받으면
      // quarantine 이 붙어 다시 Gatekeeper 앞에 서게 된다 — 설정의 그 줄로 데려간다.
      notification.on('click', () => {
        if (installer.state().installable) {
          app.focus({ steal: true })
          send(IPC.openSettings)
          return
        }
        void shell.openExternal(found.assetUrl ?? found.notesUrl)
      })
      notification.show()
    },
  )

  const installer = new UpdateInstaller(() => push())

  function current(): UpdateStatus {
    return { ...watch.status(), install: installer.state() }
  }
  function push(): void {
    send(IPC.updateEvent, current())
  }

  watch.start(registry.state().updateCheckEnabled)

  ipcMain.handle(IPC.updateStatus, () => current())
  ipcMain.on(IPC.checkUpdate, () => void watch.checkNow())
  ipcMain.on(IPC.openUpdate, () => {
    const found = watch.status().found
    void shell.openExternal(found?.assetUrl ?? releasesPageUrl())
  })
  ipcMain.on(IPC.installUpdate, () => {
    const found = watch.status().found
    if (found !== null) void installer.start(found)
  })
  ipcMain.on(IPC.restartForUpdate, () => installer.restart())
  ipcMain.on(IPC.setUpdateCheckEnabled, (_event, enabled: unknown) => {
    registry.setUpdateCheckEnabled(enabled === true)
    watch.setEnabled(enabled === true)
    pushState()
  })

  return {
    checkNow: () => watch.checkNow(),
    dispose: () => {
      watch.dispose()
      installer.onQuit()
    },
  }
}
