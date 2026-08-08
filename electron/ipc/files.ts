import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import type {
  CreateResult,
  FileEntry,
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
import { listFiles, searchText } from '../files/search'

// 파일을 다루는 핸들러들. 이 파일이 하는 일은 **경계 검사**다:
// 렌더러가 보낸 것은 무엇이든 unknown 이므로, 프로젝트 루트를 찾고 인자 꼴을 확인한
// 뒤에야 electron/files/* 의 진짜 구현을 부른다. 그 검사를 한 자리에 모아 두어야
// "루트를 못 찾으면 아무것도 건드리지 않는다" 를 눈으로 훑어 확인할 수 있다.
//
// saveImage 만 rootOf 를 안 쓴다 — 임시 폴더에 쓰기 때문이다. 그래도 여기 두는 것은
// 붙여넣기가 결국 파일 하나를 만드는 일이고, 저 혼자 파일을 차지할 만큼 다르지 않아서다.

export function registerFileIpc(
  getWindow: () => BrowserWindow | null,
  rootOf: (projectId: unknown) => string | undefined,
): void {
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
}
