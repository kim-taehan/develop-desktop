import { ipcMain } from 'electron'
import { IPC } from '../../shared/ipc/channels'
import type { ProjectView } from '../../shared/ipc/types'

// 렌더러가 알려 준 "무엇을 보고 있는지" 를 받아 둔다.
//
// **주인은 렌더러다.** 열어 둔 파일 탭은 화면의 상태라 메인이 알 길이 없다. 그래서
// 바뀔 때마다 밀어 주는 쪽을 택했다 — 메인이 물어보게 하면 답이 올 때까지 기다리는
// 길을 새로 내야 하고, MCP 도구는 그 사이 답을 못 준다.
//
// 받은 값은 신뢰하지 않고 모양만 추린다. 렌더러가 우리 코드라도 IPC 는 경계다.

export type ViewStore = Map<string, ProjectView>

export function registerViewIpc(views: ViewStore): void {
  ipcMain.on(IPC.reportView, (_event, projectId: unknown, view: unknown) => {
    if (typeof projectId !== 'string') return
    views.set(projectId, normalize(view))
  })
}

function normalize(value: unknown): ProjectView {
  const source = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const last = source['lastViewedFile']

  return {
    activeTab: typeof source['activeTab'] === 'string' ? source['activeTab'] : 'terminal',
    openFiles: toStringArray(source['openFiles']),
    lastViewedFile: typeof last === 'string' ? last : null,
    unsaved: toStringArray(source['unsaved']),
  }
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}
