import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import type { CliKind } from '../../shared/cli'
import {
  MAX_OPEN_PROJECTS,
  pruneToRecentCap,
  type DesktopState,
  type ProjectRecord,
} from '../../shared/projects/record'
import { loadState, saveState } from './store'
import { tf } from '../../shared/i18n/messages'

// 열린 탭·최근 목록·즐겨찾기·CLI 선택의 주인. 바뀔 때마다 파일에 적는다.
//
// 화면은 이 상태를 그대로 그린다 — 렌더러가 따로 목록을 들면 두 진실이 생긴다.

export class ProjectRegistry {
  #projects: ProjectRecord[]
  #openIds: string[]
  #activeId: string | null
  #defaultCli: CliKind
  #notifyEnabled: boolean
  #updateCheckEnabled: boolean
  #skipPermissions: boolean
  #mcpEnabled: boolean
  /** 저장은 한 줄로 세운다 — 두 쓰기가 겹치면 파일이 깨진다. */
  #writing: Promise<void> = Promise.resolve()

  private constructor(
    private readonly filePath: string,
    state: DesktopState,
  ) {
    this.#projects = state.projects
    this.#openIds = state.openIds
    this.#activeId = state.activeId
    this.#defaultCli = state.defaultCli
    this.#notifyEnabled = state.notifyEnabled
    this.#updateCheckEnabled = state.updateCheckEnabled
    this.#skipPermissions = state.skipPermissions
    this.#mcpEnabled = state.mcpEnabled
  }

  static async load(filePath: string): Promise<ProjectRegistry> {
    const state = await loadState(filePath)

    // 지워지거나 이름이 바뀐 폴더는 복원하지 않는다 — 없는 cwd 로 CLI 를 띄우면
    // pty 생성이 실패한다. 기록 자체는 남겨 둔다(외장 디스크일 수 있다).
    const openIds = state.openIds
      .filter((id) => {
        const project = state.projects.find((candidate) => candidate.id === id)
        return project !== undefined && existsSync(project.path)
      })
      // 상한이 줄어든 채로 앱을 올릴 수도 있다 — 저장된 목록을 그대로 믿지 않는다
      .slice(0, MAX_OPEN_PROJECTS)
    const activeId = state.activeId !== null && openIds.includes(state.activeId)
      ? state.activeId
      : (openIds[0] ?? null)

    return new ProjectRegistry(filePath, {
      projects: state.projects,
      openIds,
      activeId,
      defaultCli: state.defaultCli,
      notifyEnabled: state.notifyEnabled,
      updateCheckEnabled: state.updateCheckEnabled,
      skipPermissions: state.skipPermissions,
      mcpEnabled: state.mcpEnabled,
    })
  }

  state(): DesktopState {
    return {
      projects: this.#projects,
      openIds: this.#openIds,
      activeId: this.#activeId,
      defaultCli: this.#defaultCli,
      notifyEnabled: this.#notifyEnabled,
      updateCheckEnabled: this.#updateCheckEnabled,
      skipPermissions: this.#skipPermissions,
      mcpEnabled: this.#mcpEnabled,
    }
  }

  /**
   * 폴더를 열어 활성 탭으로 만든다. 이미 아는 폴더면 기록을 되쓴다 —
   * 같은 폴더의 탭이 둘이면 claude 도 둘이라 서로의 파일을 밟는다.
   *
   * 이미 열려 있으면 **거부가 아니라 전환한다** — 사용자 의도는 "이 프로젝트를
   * 보고 싶다" 이므로 오류를 띄울 자리가 아니다.
   *
   * 못 연 사유를 돌려준다(없는 폴더·상한). null 이면 열렸다는 뜻이다.
   */
  open(path: string, now: number, cli: CliKind): string | null {
    if (!existsSync(path)) return tf('Folder not found: {0}', path)

    const existing = this.#projects.find((project) => project.path === path)
    const alreadyOpen = existing !== undefined && this.#openIds.includes(existing.id)
    if (!alreadyOpen && this.#openIds.length >= MAX_OPEN_PROJECTS) {
      return tf('You can have at most {0} projects open. Close one first.', MAX_OPEN_PROJECTS)
    }

    // 여는 자리에서 고른 CLI 를 그대로 쓴다 — 최근 목록에서 다른 것을 골랐는데
    // 옛 기록이 이기면 고른 의미가 없다
    const project: ProjectRecord = existing
      ? { ...existing, cli, lastOpenedAt: now }
      : { id: randomUUID(), path, name: basename(path), favorite: false, cli, lastOpenedAt: now }

    this.#projects = pruneToRecentCap([
      project,
      ...this.#projects.filter((candidate) => candidate.id !== project.id),
    ])
    // 목록에서 밀려난 기록의 탭까지 닫지는 않는다 — 상한은 최근 목록의 몫이다
    if (!this.#openIds.includes(project.id)) this.#openIds = [...this.#openIds, project.id]
    this.#activeId = project.id
    this.#persist()
    return null
  }

  close(projectId: string): void {
    const index = this.#openIds.indexOf(projectId)
    if (index === -1) return

    this.#openIds = this.#openIds.filter((id) => id !== projectId)
    // 보고 있던 탭을 닫았으면 옆 탭으로 옮긴다
    if (this.#activeId === projectId) {
      this.#activeId = this.#openIds[index - 1] ?? this.#openIds[index] ?? null
    }
    this.#persist()
  }

  activate(projectId: string): void {
    if (!this.#openIds.includes(projectId)) return
    this.#activeId = projectId
    this.#persist()
  }

  /**
   * 표시용 이름을 바꾼다.
   *
   * 빈 이름은 무시한다 — 이름 없는 탭은 무엇인지 알 수 없고, 되돌릴 방법도 없다.
   * 경로는 그대로다: 동일성 판정은 언제나 path 가 한다.
   */
  rename(projectId: string, name: string): void {
    const trimmed = name.trim()
    if (trimmed === '') return

    this.#projects = this.#projects.map((project) =>
      project.id === projectId ? { ...project, name: trimmed } : project,
    )
    this.#persist()
  }

  toggleFavorite(projectId: string): void {
    this.#projects = this.#projects.map((project) =>
      project.id === projectId ? { ...project, favorite: !project.favorite } : project,
    )
    this.#persist()
  }

  /** 앞으로 열 프로젝트의 기본값. 이미 연 것은 건드리지 않는다. */
  setDefaultCli(cli: CliKind): void {
    this.#defaultCli = cli
    this.#persist()
  }

  setNotifyEnabled(enabled: boolean): void {
    this.#notifyEnabled = enabled
    this.#persist()
  }

  /** 다음에 시작하는 터미널부터 적용된다 — 돌고 있는 CLI 의 인자는 바꿀 수 없다. */
  setSkipPermissions(enabled: boolean): void {
    this.#skipPermissions = enabled
    this.#persist()
  }

  /** 끄면 부른 쪽이 서버도 내린다 — 설정만 저장하면 포트가 열린 채로 남는다. */
  setMcpEnabled(enabled: boolean): void {
    this.#mcpEnabled = enabled
    this.#persist()
  }

  setUpdateCheckEnabled(enabled: boolean): void {
    this.#updateCheckEnabled = enabled
    this.#persist()
  }

  pathOf(projectId: string): string | undefined {
    return this.#projects.find((project) => project.id === projectId)?.path
  }

  cliOf(projectId: string): CliKind | undefined {
    return this.#projects.find((project) => project.id === projectId)?.cli
  }

  #persist(): void {
    const state = this.state()
    // 쓰기 실패는 store 가 로그로 삼킨다 — 화면을 멈춰 세울 이유가 없다
    this.#writing = this.#writing.then(() => saveState(this.filePath, state))
  }

  /** 기다리는 저장이 끝날 때까지 (종료 직전·테스트에서) */
  async flush(): Promise<void> {
    await this.#writing
  }
}
