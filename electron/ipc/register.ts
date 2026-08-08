import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Notification, shell } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { toCliKind, type CliKind } from '../../shared/cli'
import { EMPTY_GIT_STATE, type GitState } from '../../shared/git/state'
import type {
  CreateResult,
  DiffResult,
  FileEntry,
  HistoryEntry,
  FileListResult,
  ReadFileResult,
  SearchResult,
  WriteFileResult,
} from '../../shared/ipc/types'
import {
  createEntry,
  readDirEntries,
  readTextFile,
  renameEntry,
  writeTextFile,
} from '../files/projectFs'
import { trashEntry } from '../files/trash'
import { openExternal, revealEntry } from '../files/external'
import { releasesPageUrl } from '../../shared/update/release'
import { UpdateWatch } from '../update/watch'
import { listFiles, searchText } from '../files/search'
import { ProjectWatcher } from '../files/watcher'
import { readDiff } from '../git/diff'
import { readHistory } from '../history/claude'
import { readGitState } from '../git/status'
import type { ProjectRegistry } from '../projects/registry'
import { ActivityWatch } from '../pty/activity'
import { CliTerminal } from '../pty/terminal'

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
 */
export function registerIpc(
  getWindow: () => BrowserWindow | null,
  registry: ProjectRegistry,
): IpcHandle {
  const terminals = new Map<string, CliTerminal>()
  const watchers = new Map<string, ProjectWatcher>()
  const activity = new Map<string, ActivityWatch>()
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
    send(IPC.stateEvent, registry.state())
  }

  // 복원된 탭도 감시 대상이다 — 첫 pushState 를 기다리면 그때까지 트리가 안 따라온다
  syncWatchers()

  /**
   * 안 보는 탭의 작업이 끝났을 때만 알린다.
   *
   * 보고 있는 탭은 화면에 이미 다 나와 있다 — 그것까지 알리면 알림이 소음이 된다.
   * 누르면 그 프로젝트로 옮겨 준다.
   */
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
      body: '작업이 끝난 것 같습니다',
      silent: false,
    })
    notification.on('click', () => {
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

  ipcMain.handle(IPC.getState, () => registry.state())

  /** 여는 자리에서 고른 CLI. 안 왔거나 모르는 값이면 기본값으로 연다. */
  const chosenCli = (value: unknown): CliKind =>
    toCliKind(value) ?? registry.state().defaultCli

  ipcMain.handle(IPC.pickProject, async (_event, cli: unknown): Promise<string | null> => {
    const window = getWindow()
    const options = {
      properties: ['openDirectory' as const, 'createDirectory' as const],
      title: '작업 폴더 선택',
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
    terminals.get(projectId)?.dispose()
    terminals.delete(projectId)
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

  /** 프로젝트 루트를 찾는다. 모르는 프로젝트면 아무 파일도 건드리지 않는다. */
  const rootOf = (projectId: unknown): string | undefined =>
    typeof projectId === 'string' ? registry.pathOf(projectId) : undefined

  ipcMain.handle(
    IPC.readDir,
    async (_event, projectId: unknown, path: unknown): Promise<FileEntry[]> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return []
      return readDirEntries(root, path)
    },
  )

  ipcMain.handle(
    IPC.readFile,
    async (_event, projectId: unknown, path: unknown): Promise<ReadFileResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return { ok: false, reason: 'not_allowed' }
      return readTextFile(root, path)
    },
  )

  ipcMain.handle(
    IPC.writeFile,
    async (
      _event,
      projectId: unknown,
      path: unknown,
      text: unknown,
      expectedMtimeMs: unknown,
    ): Promise<WriteFileResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string' || typeof text !== 'string') {
        return { ok: false, reason: 'not_allowed' }
      }
      return writeTextFile(root, path, text, typeof expectedMtimeMs === 'number' ? expectedMtimeMs : 0)
    },
  )

  ipcMain.handle(
    IPC.createEntry,
    async (_event, projectId: unknown, path: unknown, isDirectory: unknown): Promise<CreateResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return { ok: false, reason: 'not_allowed' }
      return createEntry(root, path, isDirectory === true)
    },
  )

  ipcMain.handle(
    IPC.renameEntry,
    async (_event, projectId: unknown, fromPath: unknown, toPath: unknown): Promise<CreateResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof fromPath !== 'string' || typeof toPath !== 'string') {
        return { ok: false, reason: 'not_allowed' }
      }
      return renameEntry(root, fromPath, toPath)
    },
  )

  ipcMain.handle(
    IPC.trashEntry,
    async (_event, projectId: unknown, path: unknown): Promise<CreateResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return { ok: false, reason: 'not_allowed' }

      // 되돌릴 수 있는 일이지만(휴지통) 트리에서 잘못 누르기 쉬운 자리다 — 한 번 묻는다
      const window = getWindow()
      const question = {
        type: 'question' as const,
        buttons: ['휴지통으로', '취소'],
        defaultId: 1,
        cancelId: 1,
        message: `'${path}' 을(를) 휴지통으로 보낼까요?`,
      }
      const answer = window
        ? await dialog.showMessageBox(window, question)
        : await dialog.showMessageBox(question)
      if (answer.response !== 0) return { ok: false, reason: 'failed' }

      return trashEntry(root, path)
    },
  )

  ipcMain.handle(
    IPC.openExternal,
    async (_event, projectId: unknown, path: unknown): Promise<boolean> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return false
      return openExternal(root, path)
    },
  )

  ipcMain.handle(
    IPC.revealEntry,
    async (_event, projectId: unknown, path: unknown): Promise<boolean> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') return false
      return revealEntry(root, path)
    },
  )

  ipcMain.handle(IPC.listFiles, async (_event, projectId: unknown): Promise<FileListResult> => {
    const root = rootOf(projectId)
    if (root === undefined) return { files: [], truncated: false }
    return listFiles(root)
  })

  ipcMain.handle(
    IPC.searchText,
    async (_event, projectId: unknown, query: unknown): Promise<SearchResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof query !== 'string') {
        return { matches: [], truncated: false }
      }
      return searchText(root, query)
    },
  )

  ipcMain.handle(IPC.historyList, async (_event, projectId: unknown): Promise<HistoryEntry[]> => {
    const root = rootOf(projectId)
    // claude 만 우리가 읽을 수 있는 자리에 대화를 쌓는다
    if (root === undefined || typeof projectId !== 'string') return []
    if (registry.cliOf(projectId) !== 'claude') return []
    return readHistory(root)
  })

  /**
   * 붙여넣은 이미지는 클립보드에만 있어 경로가 없다 — CLI 는 경로로만 읽으므로
   * 임시 폴더에 내려 준다. 지우지 않는다: 대화가 끝날 때까지 살아 있어야 하고,
   * OS 가 임시 폴더를 치운다.
   */
  ipcMain.handle(
    IPC.saveImage,
    async (_event, bytes: unknown, ext: unknown): Promise<string | null> => {
      if (!(bytes instanceof Uint8Array)) return null
      // 확장자는 렌더러가 준 것이다. 파일 이름에 쓰므로 글자·숫자만 받는다.
      const suffix = typeof ext === 'string' && /^[a-z0-9]+$/i.test(ext) ? ext : 'png'
      const dir = join(tmpdir(), 'develop-desktop')
      try {
        await mkdir(dir, { recursive: true })
        const path = join(dir, `paste-${Date.now()}.${suffix}`)
        await writeFile(path, bytes)
        return path
      } catch {
        return null
      }
    },
  )

  ipcMain.handle(IPC.gitState, async (_event, projectId: unknown): Promise<GitState> => {
    const root = rootOf(projectId)
    if (root === undefined) return { ...EMPTY_GIT_STATE }
    return readGitState(root)
  })

  ipcMain.handle(
    IPC.gitDiff,
    async (_event, projectId: unknown, path: unknown, untracked: unknown): Promise<DiffResult> => {
      const root = rootOf(projectId)
      if (root === undefined || typeof path !== 'string') {
        return { ok: false, reason: '열려 있지 않은 프로젝트입니다' }
      }
      return readDiff(root, path, untracked === true)
    },
  )

  ipcMain.handle(
    IPC.termStart,
    (
      _event,
      projectId: unknown,
      cols: unknown,
      rows: unknown,
      resumeId: unknown,
    ): string | null => {
      if (typeof projectId !== 'string') return null
      const path = registry.pathOf(projectId)
      const cli = registry.cliOf(projectId)
      if (path === undefined || cli === undefined) return null

      terminals.get(projectId)?.dispose()
      terminals.delete(projectId)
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
        // 이어서 열기는 claude 만 — 다른 CLI 에 모르는 인자를 넘기면 못 뜬다
        const args =
          cli === 'claude' && typeof resumeId === 'string' ? ['--resume', resumeId] : []

        const started: CliTerminal = new CliTerminal(
          cli,
          path,
          typeof cols === 'number' ? cols : 80,
          typeof rows === 'number' ? rows : 24,
          args,
          {
            onData: (chunk) => {
              if (terminals.get(projectId) !== started) return
              watch.saw(chunk)
              send(IPC.termData, projectId, chunk)
            },
            onExit: (code) => {
              if (terminals.get(projectId) !== started) return
              terminals.delete(projectId)
              watch.dispose()
              send(IPC.termActivity, projectId, false)
              send(IPC.termExit, projectId, code)
            },
          },
        )
        terminals.set(projectId, started)
        return null
      } catch (error) {
        // 못 찾은 CLI·못 띄운 pty. 던지면 렌더러에서 조용히 사라지고 빈 터미널만 남는다.
        return error instanceof Error ? error.message : String(error)
      }
    },
  )

  ipcMain.on(IPC.termInput, (_event, projectId: unknown, data: unknown) => {
    if (typeof projectId === 'string' && typeof data === 'string') {
      terminals.get(projectId)?.write(data)
    }
  })

  ipcMain.on(IPC.termResize, (_event, projectId: unknown, cols: unknown, rows: unknown) => {
    if (typeof projectId === 'string' && typeof cols === 'number' && typeof rows === 'number') {
      terminals.get(projectId)?.resize(cols, rows)
    }
  })

  return {
    checkUpdate: () => void updates.checkNow(),
    dispose: () => {
      updates.dispose()
      for (const watch of activity.values()) watch.dispose()
      activity.clear()
      for (const terminal of terminals.values()) terminal.dispose()
      terminals.clear()
      for (const watcher of watchers.values()) watcher.dispose()
      watchers.clear()
    },
  }
}
