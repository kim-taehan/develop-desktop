import { join } from 'node:path'
import { app, BrowserWindow, clipboard, ipcMain, screen, shell } from 'electron'
import { IPC } from '../shared/ipc/channels'
import type { UiPrefs } from '../shared/ipc/types'
import { EMPTY_UI_PREFS, loadUiPrefs, uiPrefsPath, UiPrefsStore } from './ui/prefs'
import { LANGS, setCurrentLang, type Lang } from '../shared/i18n/messages'
import { registerIpc } from './ipc/register'
import { buildAppMenu } from './menu'
import { ProjectRegistry } from './projects/registry'
import { storePath } from './projects/store'
import {
  loadWindowState,
  placementFor,
  windowStatePath,
  WindowStateStore,
  type WindowState,
} from './window/bounds'

// 메뉴의 "About …"·"Quit …" 가 쓰는 이름. ready 전에 정해야 그 라벨에 반영된다.
//
// 맨 왼쪽 메뉴 제목은 이걸로 안 바뀐다 — macOS 가 실행 중인 번들의 CFBundleName 을
// 쓴다. 포장한 앱은 맞고, `npm run dev` 는 Electron.app 이라 "Electron" 으로 보인다.
/** dev 스크립트가 넣어 주면 빌드 산출물 대신 vite 개발 서버를 로드한다. */
const DEV_SERVER_URL = process.env.DEVDESK_DEV_SERVER_URL

// 개발용은 이름과 저장 폴더를 갈라 둔다.
//
// 이름이 같으면 userData 경로가 같고, 그러면 dev 와 배포판이 **같은 projects.json 과
// 창 위치를 함께 덮어쓴다.** 둘을 같이 띄우면 열어 둔 탭이 뒤섞이는데, 그 어긋남은
// 다음에 앱을 켤 때까지 안 보인다 — 개발하다 배포판 작업을 잃는 길이다.
//
// 포트는 갈라 둘 것이 없다: MCP 서버는 매번 빈 포트를 받아 뜨고, vite 개발 서버는
// 포장한 앱이 아예 쓰지 않는다.
app.setName(DEV_SERVER_URL ? 'Develop Desktop Dev' : 'Develop Desktop')
if (DEV_SERVER_URL) {
  app.setPath('userData', join(app.getPath('appData'), 'Develop Desktop Dev'))
}

let mainWindow: BrowserWindow | null = null

// 창을 만들기 전에 채운다 — createWindow 가 바로 쓴다
let windowStore: WindowStateStore | null = null
let savedWindow: WindowState = { bounds: null, maximized: false }
// preload 가 창이 뜨는 길에 동기로 물어본다 — 그때 이미 채워져 있어야 한다
let uiStore: UiPrefsStore | null = null
// 언어가 바뀌면 다시 부른다. whenReady 안에서 채워진다.
let rebuildMenu: () => void = () => {}

/** 모르는 값은 그냥 둔다 — 기본값(영어)이 선다. 아는 값인지는 렌더러와 같은 목록으로 가린다. */
function applyLang(value: string): void {
  if ((LANGS as readonly string[]).includes(value)) setCurrentLang(value as Lang)
}

function createWindow(): void {
  // screen 은 ready 뒤에만 부를 수 있다. 지금 붙어 있는 화면을 그때그때 다시 읽는다 —
  // 앱을 켜 둔 채로 모니터를 뽑았다가 창을 다시 열 수도 있다.
  const workAreas = screen.getAllDisplays().map((display) => display.workArea)

  mainWindow = new BrowserWindow({
    ...placementFor(savedWindow, workAreas),
    // 개발용은 제목이 달라야 창을 헷갈리지 않는다
    title: app.getName(),
    backgroundColor: '#16181d',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (savedWindow.maximized) mainWindow.maximize()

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

  // 최대화 중에는 getBounds 가 꽉 찬 크기를 준다 — 그걸 적어 두면 최대화를 풀었을 때
  // 돌아갈 자리가 사라진다. getNormalBounds 는 최대화 이전의 자리를 그대로 준다.
  const remember = (): void => {
    if (mainWindow === null || mainWindow.isDestroyed()) return
    // 파일뿐 아니라 savedWindow 도 갱신한다 — macOS 는 창을 닫아도 앱이 살아 있어서
    // Dock 으로 다시 열면 여기를 읽는다. 안 고치면 실행 당시의 자리로 되돌아간다.
    savedWindow = { bounds: mainWindow.getNormalBounds(), maximized: mainWindow.isMaximized() }
    windowStore?.save(savedWindow)
  }
  mainWindow.on('resize', remember)
  mainWindow.on('move', remember)
  mainWindow.on('maximize', remember)
  mainWindow.on('unmaximize', remember)
  // 닫히기 전에 마지막 자리를 붙잡는다 — 창을 끌다가 바로 끄면 묶어 둔 저장이 아직 안 나갔다
  mainWindow.on('close', () => {
    remember()
    void windowStore?.flush()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

void app.whenReady().then(async () => {
  // 창을 만들기 전에 읽는다 — 렌더러가 getState 를 부를 때 이미 준비돼 있어야 한다
  const registry = await ProjectRegistry.load(storePath(app.getPath('userData')))
  const windowFile = windowStatePath(app.getPath('userData'))
  windowStore = new WindowStateStore(windowFile)
  savedWindow = await loadWindowState(windowFile)

  const uiFile = uiPrefsPath(app.getPath('userData'))
  uiStore = new UiPrefsStore(uiFile, await loadUiPrefs(uiFile))
  // 메뉴를 세우기 전에 언어를 정한다 — 메뉴 이름이 그 언어로 나와야 한다
  applyLang(uiStore.prefs.lang)
  // sendSync 다 — 답을 returnValue 로 놓아야 preload 가 풀린다
  ipcMain.on(IPC.uiPrefs, (event) => {
    event.returnValue = uiStore?.prefs ?? { ...EMPTY_UI_PREFS }
  })
  ipcMain.on(IPC.setUiPref, (_event, key: keyof UiPrefs, value: string) => {
    uiStore?.set(key, value)
    // 앱 메뉴는 네이티브라 렌더러가 다시 그릴 수 없다 — 언어가 바뀌면 여기서 다시 세운다
    if (key === 'lang') {
      applyLang(value)
      rebuildMenu()
    }
  })

  // 터미널에서 고른 글자. 렌더러가 스스로 못 넣는 것은 아니지만, 클립보드는 메인의
  // 것이라 여기로 모은다 — 창이 포커스를 쥐었는지 같은 조건을 타지 않는다.
  ipcMain.on(IPC.copyText, (_event, text: string) => {
    if (typeof text === 'string' && text !== '') clipboard.writeText(text)
  })

  const ipc = registerIpc(() => mainWindow, registry)
  app.on('before-quit', () => {
    ipc.dispose()
    void windowStore?.flush()
    void uiStore?.flush()
  })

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

  // 언어가 바뀔 때마다 같은 손잡이로 다시 세운다 — 항목 구성은 그대로고 이름만 달라진다
  rebuildMenu = () =>
    buildAppMenu({
      onSettings: openSettings,
      onBroadcast: toRenderer(IPC.openBroadcast),
      // 확인만 하면 결과가 어디에도 안 보인다 — 설정을 함께 열어 그 줄을 보여준다
      onCheckUpdate: () => {
        ipc.checkUpdate()
        openSettings()
      },
    })
  rebuildMenu()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
