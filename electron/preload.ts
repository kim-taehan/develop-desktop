import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC } from '../shared/ipc/channels'
import type {
  CreateResult,
  DevBridge,
  DiffResult,
  FileEntry,
  FileListResult,
  HistoryEntry,
  PtyKind,
  ReadFileResult,
  SearchResult,
  UiPrefs,
  UpdateStatus,
  WriteFileResult,
} from '../shared/ipc/types'
import type { GitState } from '../shared/git/state'
import type { DesktopState } from '../shared/projects/record'

const bridge: DevBridge = {
  getState: () => ipcRenderer.invoke(IPC.getState) as Promise<DesktopState>,
  onState: (listener) => {
    const handler = (_event: unknown, state: DesktopState): void => listener(state)
    ipcRenderer.on(IPC.stateEvent, handler)
    return () => {
      ipcRenderer.off(IPC.stateEvent, handler)
    }
  },
  pickProject: (cli) => ipcRenderer.invoke(IPC.pickProject, cli) as Promise<string | null>,
  openProject: (path, cli) =>
    ipcRenderer.invoke(IPC.openProject, path, cli) as Promise<string | null>,
  activateProject: (projectId) => ipcRenderer.send(IPC.activateProject, projectId),
  closeProject: (projectId) => ipcRenderer.send(IPC.closeProject, projectId),
  toggleFavorite: (projectId) => ipcRenderer.send(IPC.toggleFavorite, projectId),
  renameProject: (projectId, name) => ipcRenderer.send(IPC.renameProject, projectId, name),
  setDefaultCli: (cli) => ipcRenderer.send(IPC.setDefaultCli, cli),
  setNotifyEnabled: (enabled) => ipcRenderer.send(IPC.setNotifyEnabled, enabled),
  setSkipPermissions: (enabled) => ipcRenderer.send(IPC.setSkipPermissions, enabled),
  setMcpEnabled: (enabled) => ipcRenderer.send(IPC.setMcpEnabled, enabled),
  // 함수가 아니라 값이다 — 여기서 한 번 받아 두면 첫 렌더가 곧바로 읽는다.
  // sendSync 는 렌더러를 멈추지만, preload 는 화면이 뜨기 전이고 딱 한 번이다.
  uiPrefs: ipcRenderer.sendSync(IPC.uiPrefs) as UiPrefs,
  setUiPref: (key, value) => ipcRenderer.send(IPC.setUiPref, key, value),
  copyText: (text) => ipcRenderer.send(IPC.copyText, text),
  reportView: (projectId, view) => ipcRenderer.send(IPC.reportView, projectId, view),
  onOpenFile: (listener) => {
    const handler = (_event: unknown, projectId: string, path: string, line?: number): void =>
      listener(projectId, path, line)
    ipcRenderer.on(IPC.openFileEvent, handler)
    return () => {
      ipcRenderer.off(IPC.openFileEvent, handler)
    }
  },
  setUpdateCheckEnabled: (enabled) => ipcRenderer.send(IPC.setUpdateCheckEnabled, enabled),
  getUpdateStatus: () => ipcRenderer.invoke(IPC.updateStatus) as Promise<UpdateStatus>,
  onUpdateStatus: (listener) => {
    const handler = (_event: unknown, status: UpdateStatus): void => listener(status)
    ipcRenderer.on(IPC.updateEvent, handler)
    return () => {
      ipcRenderer.off(IPC.updateEvent, handler)
    }
  },
  checkUpdate: () => ipcRenderer.send(IPC.checkUpdate),
  openUpdateDownload: () => ipcRenderer.send(IPC.openUpdate),
  installUpdate: () => ipcRenderer.send(IPC.installUpdate),
  restartForUpdate: () => ipcRenderer.send(IPC.restartForUpdate),
  onOpenSettings: (listener) => {
    const handler = (): void => listener()
    ipcRenderer.on(IPC.openSettings, handler)
    return () => {
      ipcRenderer.off(IPC.openSettings, handler)
    }
  },
  onOpenBroadcast: (listener) => {
    const handler = (): void => listener()
    ipcRenderer.on(IPC.openBroadcast, handler)
    return () => {
      ipcRenderer.off(IPC.openBroadcast, handler)
    }
  },
  onFilesChanged: (listener) => {
    const handler = (_event: unknown, projectId: string): void => listener(projectId)
    ipcRenderer.on(IPC.filesEvent, handler)
    return () => {
      ipcRenderer.off(IPC.filesEvent, handler)
    }
  },
  readDir: (projectId, path) =>
    ipcRenderer.invoke(IPC.readDir, projectId, path) as Promise<FileEntry[]>,
  readFile: (projectId, path) =>
    ipcRenderer.invoke(IPC.readFile, projectId, path) as Promise<ReadFileResult>,
  writeFile: (projectId, path, text, expectedMtimeMs) =>
    ipcRenderer.invoke(
      IPC.writeFile,
      projectId,
      path,
      text,
      expectedMtimeMs,
    ) as Promise<WriteFileResult>,
  createEntry: (projectId, path, isDirectory) =>
    ipcRenderer.invoke(IPC.createEntry, projectId, path, isDirectory) as Promise<CreateResult>,
  renameEntry: (projectId, fromPath, toPath) =>
    ipcRenderer.invoke(IPC.renameEntry, projectId, fromPath, toPath) as Promise<CreateResult>,
  trashEntry: (projectId, path) =>
    ipcRenderer.invoke(IPC.trashEntry, projectId, path) as Promise<CreateResult>,
  openExternal: (projectId, path) =>
    ipcRenderer.invoke(IPC.openExternal, projectId, path) as Promise<boolean>,
  revealEntry: (projectId, path) =>
    ipcRenderer.invoke(IPC.revealEntry, projectId, path) as Promise<boolean>,
  listFiles: (projectId) => ipcRenderer.invoke(IPC.listFiles, projectId) as Promise<FileListResult>,
  searchText: (projectId, query) =>
    ipcRenderer.invoke(IPC.searchText, projectId, query) as Promise<SearchResult>,
  historyList: (projectId) =>
    ipcRenderer.invoke(IPC.historyList, projectId) as Promise<HistoryEntry[]>,
  pathForFile: (file) => webUtils.getPathForFile(file),
  saveImage: (bytes, ext) =>
    ipcRenderer.invoke(IPC.saveImage, bytes, ext) as Promise<string | null>,
  gitState: (projectId) => ipcRenderer.invoke(IPC.gitState, projectId) as Promise<GitState>,
  gitDiff: (projectId, path, untracked) =>
    ipcRenderer.invoke(IPC.gitDiff, projectId, path, untracked) as Promise<DiffResult>,
  startTerminal: (projectId, kind, cols, rows, resumeId) =>
    ipcRenderer.invoke(
      IPC.termStart,
      projectId,
      kind,
      cols,
      rows,
      resumeId,
    ) as Promise<string | null>,
  sendInput: (projectId, kind, data) => ipcRenderer.send(IPC.termInput, projectId, kind, data),
  resize: (projectId, kind, cols, rows) =>
    ipcRenderer.send(IPC.termResize, projectId, kind, cols, rows),
  onData: (listener) => {
    const handler = (_event: unknown, projectId: string, kind: PtyKind, chunk: string): void =>
      listener(projectId, kind, chunk)
    ipcRenderer.on(IPC.termData, handler)
    return () => {
      ipcRenderer.off(IPC.termData, handler)
    }
  },
  onExit: (listener) => {
    const handler = (_event: unknown, projectId: string, kind: PtyKind, code: number): void =>
      listener(projectId, kind, code)
    ipcRenderer.on(IPC.termExit, handler)
    return () => {
      ipcRenderer.off(IPC.termExit, handler)
    }
  },
  onActivity: (listener) => {
    const handler = (_event: unknown, projectId: string, busy: boolean): void =>
      listener(projectId, busy)
    ipcRenderer.on(IPC.termActivity, handler)
    return () => {
      ipcRenderer.off(IPC.termActivity, handler)
    }
  },
}

contextBridge.exposeInMainWorld('dev', bridge)
