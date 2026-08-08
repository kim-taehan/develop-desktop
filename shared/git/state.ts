// git 상태. main 과 renderer 가 같은 타입을 본다.
//
// 담긴 것(staged)과 안 담긴 것을 나누지 않는다 — 이 패널은 **무엇이 바뀌었는지**만
// 보여주고, 담고 커밋하는 일은 CLI 에게 맡긴다. 나누면 화면에 없는 담기 버튼을
// 설명해야 한다.

export type GitFileStatus =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'untracked'
  | 'conflicted'

export interface GitFile {
  /** 루트 기준 상대경로 */
  path: string
  status: GitFileStatus
  /** 이름이 바뀐 경우의 옛 이름 */
  oldPath?: string
  /** 늘어난 줄 / 줄어든 줄. 바이너리처럼 셀 수 없으면 둘 다 0. */
  added: number
  removed: number
}

export interface GitState {
  isRepo: boolean
  branch: string | null
  /** 원격보다 앞선/뒤진 커밋 수. `git fetch` 는 하지 않으므로 마지막으로 받아온 기준이다. */
  ahead: number
  behind: number
  files: GitFile[]
  /** 읽지 못한 사유. 있으면 목록 대신 이걸 보여준다. */
  error?: string
}

export const EMPTY_GIT_STATE: GitState = {
  isRepo: false,
  branch: null,
  ahead: 0,
  behind: 0,
  files: [],
}
