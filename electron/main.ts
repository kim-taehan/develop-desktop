import { join } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import { IPC } from '../shared/ipc/channels'
import { registerIpc } from './ipc/register'
import { buildAppMenu } from './menu'
import { ProjectRegistry } from './projects/registry'
import { storePath } from './projects/store'

// 메뉴의 "About …"·"Quit …" 가 쓰는 이름. ready 전에 정해야 그 라벨에 반영된다.
//
// 맨 왼쪽 메뉴 제목은 이걸로 안 바뀐다 — macOS 가 실행 중인 번들의 CFBundleName 을
// 쓴다. 포장한 앱은 맞고, `npm run dev` 는 Electron.app 이라 "Electron" 으로 보인다.
app.setName('Develop Desktop')

/** dev 스크립트가 넣어 주면 빌드 산출물 대신 vite 개발 서버를 로드한다. */
const DEV_SERVER_URL = process.env.DEVDESK_DEV_SERVER_URL

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Develop Desktop',
    backgroundColor: '#16181d',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // 마크다운 미리보기의 링크를 그냥 두면 앱 창이 그 페이지로 바뀌어 돌아올 길이 없다.
  // 밖(기본 브라우저)으로 보낸다. http(s) 만 — 다른 스킴을 OS 에 넘기지 않는다.
  const openOutside = (url: string): boolean => {
    if (!url.startsWith('http://') && !url.startsWith('https://')) return false
    void shell.openExternal(url)
    return true
  }
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    // 새로고침(같은 주소)은 그대로 둔다
    if (url === mainWindow?.webContents.getURL()) return
    event.preventDefault()
    openOutside(url)
  })

  if (DEV_SERVER_URL) void mainWindow.loadURL(DEV_SERVER_URL)
  else void mainWindow.loadFile(join(__dirname, '../../dist/index.html'))

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

void app.whenReady().then(async () => {
  // 창을 만들기 전에 읽는다 — 렌더러가 getState 를 부를 때 이미 준비돼 있어야 한다
  const registry = await ProjectRegistry.load(storePath(app.getPath('userData')))
  const ipc = registerIpc(() => mainWindow, registry)
  app.on('before-quit', ipc.dispose)

  // 「…에 관하여」 패널. 안 정하면 Electron 의 이름·버전이 그대로 뜬다.
  app.setAboutPanelOptions({
    applicationName: 'Develop Desktop',
    applicationVersion: app.getVersion(),
    copyright: '© 2026 kim-taehan',
  })

  const toRenderer = (channel: string) => (): void => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel)
  }
  const openSettings = toRenderer(IPC.openSettings)

  buildAppMenu({
    onSettings: openSettings,
    onBroadcast: toRenderer(IPC.openBroadcast),
    // 확인만 하면 결과가 어디에도 안 보인다 — 설정을 함께 열어 그 줄을 보여준다
    onCheckUpdate: () => {
      ipc.checkUpdate()
      openSettings()
    },
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
