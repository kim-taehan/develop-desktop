import { ipcMain } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import { EMPTY_GIT_STATE, type GitState } from '../../shared/git/state'
import type { DiffResult, HistoryEntry } from '../../shared/ipc/types'
import { readDiff } from '../git/diff'
import { readGitState } from '../git/status'
import { readHistory } from '../history/claude'
import type { ProjectRegistry } from '../projects/registry'

// 프로젝트를 **읽기만** 하는 조회 핸들러: git 상태·diff, 그리고 CLI 가 남긴 대화 이력.
//
// 우리가 쓰지 않은 것을 읽어 화면에 보여주기만 한다는 점이 같다 — 파일 핸들러와 달리
// 아무것도 바꾸지 않으니 잘못 불러도 잃을 것이 없고, 그래서 경계 검사도 루트 확인 한 줄로 끝난다.
// 그 얕음이 files.ts 와 섞이면 오히려 "여기 있는 것은 다 안전하다" 는 착각을 만든다.

export function registerInspectIpc(
  registry: ProjectRegistry,
  rootOf: (projectId: unknown) => string | undefined,
): void {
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

  ipcMain.handle(IPC.historyList, async (_event, projectId: unknown): Promise<HistoryEntry[]> => {
    const root = rootOf(projectId)
    // claude 만 우리가 읽을 수 있는 자리에 대화를 쌓는다
    if (root === undefined || typeof projectId !== 'string') return []
    if (registry.cliOf(projectId) !== 'claude') return []
    return readHistory(root)
  })
}
