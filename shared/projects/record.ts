import type { CliKind } from '../cli'

// 프로젝트 하나의 기록. main 과 renderer 가 같은 타입을 본다.
//
// 동일성 판정은 언제나 `path` 로 한다 — `name` 은 표시용이고,
// `id` 는 목록·터미널·이벤트가 프로젝트를 가리키는 손잡이다.

export interface ProjectRecord {
  id: string
  /** 절대경로. 동일성 판정의 유일한 기준. */
  path: string
  name: string
  /** 즐겨찾기. 정렬을 올리고 최근 목록 상한에서 빠진다. */
  favorite: boolean
  /** 이 프로젝트에서 띄울 CLI. 프로젝트마다 고른 것이라 기본값이 바뀌어도 안 흔들린다. */
  cli: CliKind
  /** epoch ms */
  lastOpenedAt: number
}

/** 화면이 그리는 데 필요한 전부. 주인은 메인이다. */
export interface DesktopState {
  /** 알고 있는 프로젝트 전부 (최근 목록의 재료) */
  projects: ProjectRecord[]
  /** 지금 열려 있는 탭. 순서가 탭 순서다. */
  openIds: string[]
  activeId: string | null
  /** 새 프로젝트를 열 때 미리 고를 CLI */
  defaultCli: CliKind
  /** 안 보는 탭의 작업이 끝났을 때 OS 알림을 띄울지 */
  notifyEnabled: boolean
  /** 새 버전이 나왔는지 스스로 확인할지 */
  updateCheckEnabled: boolean
  /**
   * claude 를 --dangerously-skip-permissions 로 띄울지.
   *
   * 이미 떠 있는 터미널에는 소급되지 않는다 — 다음에 시작하는 터미널부터다.
   */
  skipPermissions: boolean
  /**
   * claude 에게 이 앱을 조작할 MCP 도구를 줄지.
   *
   * 켜면 메인이 127.0.0.1 에 서버를 하나 띄운다 — 끈 동안에는 듣는 포트가 없다.
   * 터미널은 띄울 때 주소를 인자로 받으므로, 이미 돌고 있는 CLI 는 그대로다.
   */
  mcpEnabled: boolean
}

/** 최근 목록 상한. 즐겨찾기는 여기 세지 않는다. */
export const RECENT_CAP = 15

/**
 * 동시에 열 수 있는 프로젝트 수.
 *
 * 탭 하나가 claude 하나라 무한정 열 수 없고, 탭 폭도 1/6 까지만 좁아진다.
 */
export const MAX_OPEN_PROJECTS = 6

/**
 * 즐겨찾기 먼저, 그 안에서 최근 연 순.
 *
 * 정렬을 한곳에 두는 이유는 목록과 화면이 같은 순서를 보여야 하기 때문이다.
 * 각자 정렬하면 어디선가 어긋난다.
 */
export function sortProjects(projects: readonly ProjectRecord[]): ProjectRecord[] {
  return [...projects].sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
    return b.lastOpenedAt - a.lastOpenedAt
  })
}

/**
 * 최근 목록 상한을 적용한다.
 *
 * **즐겨찾기는 세지도 지우지도 않는다.** 세면 한동안 안 연 즐겨찾기가 조용히 사라져
 * 즐겨찾기를 한 의미가 없어진다.
 */
export function pruneToRecentCap(
  projects: readonly ProjectRecord[],
  cap: number = RECENT_CAP,
): ProjectRecord[] {
  let kept = 0
  return sortProjects(projects).filter((project) => {
    if (project.favorite) return true
    kept += 1
    return kept <= cap
  })
}
