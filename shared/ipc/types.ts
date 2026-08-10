import type { CliKind } from '../cli'
import type { GitState } from '../git/state'
import type { DesktopState } from '../projects/record'

/**
 * 프로젝트 하나가 쥐는 pty 두 종류.
 *
 * `'cli'` 는 고른 CLI(claude 등), `'shell'` 은 로그를 지켜보는 셸이다. 렌더러는
 * 이 값을 projectId 와 **따로** 넘긴다 — 둘을 합친 키는 메인 안에서만 만든다.
 * 합치는 규칙이 두 프로세스에 걸치면 한쪽만 바뀌었을 때 조용히 어긋난다.
 */
export type PtyKind = 'cli' | 'shell'

/** 파일 트리의 한 항목. `path` 는 프로젝트 루트 기준 상대경로다. */
export interface FileEntry {
  name: string
  path: string
  isDirectory: boolean
}

export type ReadFileResult =
  | { ok: true; text: string; mtimeMs: number }
  | { ok: false; reason: 'not_allowed' | 'unreadable' | 'too_large' | 'binary' }

export type WriteFileResult =
  | { ok: true; mtimeMs: number }
  | { ok: false; reason: 'not_allowed' | 'unwritable' | 'stale' }

export interface SearchMatch {
  /** 루트 기준 상대경로 */
  file: string
  line: number
  /** 그 줄 내용 (앞뒤를 자른 것) */
  preview: string
}

/** 상한에 걸려 잘렸는지 함께 준다 — 없는 줄 알면 다시 찾지 않는다 */
export interface SearchResult {
  matches: SearchMatch[]
  truncated: boolean
}

/** claude 대화 하나. 우리가 만든 형식이 아니라 읽기만 한다. */
export interface HistoryEntry {
  sessionId: string
  /** 첫 사용자 메시지에서 뽑은 한 줄 */
  title: string
  /** epoch ms */
  updatedAt: number
}

/** 지금 것보다 새 릴리스 하나 */
export interface UpdateFound {
  version: string
  /** 이 기계에 맞는 자산의 고정 주소. 안 만드는 조합이면 null. */
  assetUrl: string | null
  /** 릴리스 페이지 (변경 내역) */
  notesUrl: string
}

/**
 * 받아서 갈아 끼우기의 현재 모습.
 *
 * 확인(UpdateStatus 의 나머지)과 갈라 둔다 — 확인은 저절로 돌지만 이쪽은 사용자가
 * 누르지 않으면 idle 에서 움직이지 않는다.
 */
export interface UpdateInstallState {
  /**
   * 앱이 직접 설치할 수 있는 자리인지 (macOS 포장판).
   *
   * 아니면 화면은 예전처럼 브라우저로 받게 한다 — 눌러도 실패만 하는 버튼을 두지 않는다.
   */
  installable: boolean
  phase: 'idle' | 'downloading' | 'ready' | 'failed'
  /**
   * 받고 있거나 받아 둔 버전. idle 이면 null.
   *
   * UpdateFound 를 다시 보지 않으려고 여기 적는다 — 릴리스가 지워지면 확인 쪽 found 는
   * null 로 돌아가는데, 그렇다고 **이미 받아 둔 것을 못 쓰게 되지는 않는다.**
   */
  version: string | null
  /** downloading 일 때의 진행률. 길이를 모르면 -1 — 0 이면 멈춘 것처럼 보인다. */
  percent: number
  /** failed 일 때의 사유 */
  error: string | null
}

/** 업데이트 확인의 현재 모습. 주인은 메인이다. */
export interface UpdateStatus {
  /** 지금 도는 버전 */
  current: string
  /** 확인 중인지 — 버튼을 두 번 누르지 않게 */
  checking: boolean
  /** 마지막으로 확인한 시각(epoch ms). 아직 안 봤으면 0. */
  checkedAt: number
  /** 더 새 것. 없거나 아직 모르면 null. */
  found: UpdateFound | null
  /** 마지막 확인이 실패한 사유. 성공하면 null. */
  failure: string | null
  /** 받아서 갈아 끼우기가 어디까지 왔는지 */
  install: UpdateInstallState
}

/**
 * 한 프로젝트에서 사용자가 무엇을 보고 있는지. **주인은 렌더러다** — 열어 둔 탭은
 * 화면의 상태라 메인이 알 길이 없으므로, 바뀔 때마다 렌더러가 알려 준다.
 *
 * MCP 도구가 이걸 읽어 "이거", "여기" 같은 말을 풀어낸다.
 */
export interface ProjectView {
  /** 지금 보고 있는 본문 탭. `terminal` 이면 claude 화면이다. */
  activeTab: string
  /** 열어 둔 파일 탭 (왼쪽부터). diff 탭은 `git:` 접두사가 붙는다. */
  openFiles: string[]
  /**
   * 마지막으로 본 파일.
   *
   * **claude 화면으로 돌아와도 남는다.** 파일을 보는 동안에는 채팅이 가려져 있어
   * 사용자가 말을 거는 순간의 활성 탭은 늘 `terminal` 이다 — "이거" 가 가리키는 것은
   * 지금 보는 탭이 아니라 방금까지 보던 파일이다.
   */
  lastViewedFile: string | null
  /** 앱에서 고쳤지만 아직 저장 안 한 파일 — 디스크에는 옛 내용이 있다 */
  unsaved: string[]
}

/** 만들기·이름 변경·휴지통 결과 */
export type CreateResult =
  | { ok: true }
  | { ok: false; reason: 'not_allowed' | 'exists' | 'failed' }

export type DiffResult = { ok: true; patch: string } | { ok: false; reason: string }

export interface FileListResult {
  files: string[]
  truncated: boolean
}

/**
 * 이 컴퓨터의 화면 취향. 메인이 ui.json 에 들고 있다.
 *
 * 값은 검사하지 않은 문자열이다 — 아는 테마·언어인지는 렌더러가 가린다.
 * 고른 적이 없으면 빈 문자열이고, 그때는 각 훅의 기본값이 선다.
 */
export interface UiPrefs {
  theme: string
  lang: string
  /** 사이드바 폭(픽셀). 숫자도 문자열로 나른다 — 메인은 해석하지 않는다. */
  sidebarWidth: string
  /** 접혀 있으면 '1' */
  sidebarCollapsed: string
  /** 셸 드로어 높이(픽셀). 접혀 있어도 기억한다 — 0 으로 저장하면 돌아갈 자리를 잃는다. */
  shellDrawerHeight: string
}

/**
 * preload 가 렌더러에 노출하는 브리지.
 *
 * 프로젝트 상태를 바꾸는 것들은 결과를 onState 로만 알린다 — 두 길로 오면
 * 어느 쪽이 최신인지 다투게 된다. 다만 열기는 실패할 수 있어(상한·없는 폴더)
 * 그 사유만 돌려준다.
 */
export interface DevBridge {
  getState(): Promise<DesktopState>
  onState(listener: (state: DesktopState) => void): () => void
  /** 폴더 선택 대화상자를 띄워 그 CLI 로 연다. 못 열면 사유를, 열었으면 null. */
  pickProject(cli: CliKind): Promise<string | null>
  /** 최근 목록에서 고른 폴더를 연다 */
  openProject(path: string, cli: CliKind): Promise<string | null>
  activateProject(projectId: string): void
  closeProject(projectId: string): void
  toggleFavorite(projectId: string): void
  renameProject(projectId: string, name: string): void
  /** 앞으로 열 프로젝트의 기본값 */
  setDefaultCli(cli: CliKind): void
  setNotifyEnabled(enabled: boolean): void
  /** 다음에 시작하는 터미널부터 적용된다 — 이미 떠 있는 CLI 는 그대로다 */
  setSkipPermissions(enabled: boolean): void
  /** 끄면 듣던 포트도 닫힌다. 다음에 시작하는 터미널부터 도구가 붙는다. */
  setMcpEnabled(enabled: boolean): void
  /**
   * 지난번에 고른 테마·언어. **함수가 아니라 값이다** — preload 가 창이 뜨기 전에
   * 한 번 받아 둔다. 첫 렌더가 이것을 그대로 읽어야 기본 테마·한국어가 한 번
   * 번쩍이고 바뀌는 일이 없다.
   */
  uiPrefs: UiPrefs
  /** 한 칸만 바꾼다. 메인이 나머지를 그대로 두고 ui.json 에 쓴다. */
  setUiPref(key: keyof UiPrefs, value: string): void
  /**
   * 클립보드에 글자를 넣는다.
   *
   * 터미널의 선택은 xterm 이 자기가 그리는 것이라 DOM 선택이 아니다 — 메뉴의 복사가
   * 집어갈 것이 없어 ⌘C 가 빈손으로 돈다. 그래서 고른 글자를 직접 넘긴다.
   */
  copyText(text: string): void
  /**
   * MCP 도구가 파일을 열라고 했다. `path` 는 그 프로젝트 루트 기준 상대경로다.
   *
   * 보고 있는 탭으로 옮기지는 않는다 — 뒤에서 도는 CLI 가 화면을 낚아채면
   * 알림보다 더한 방해가 된다.
   */
  onOpenFile(listener: (projectId: string, path: string, line?: number) => void): () => void
  /** 보고 있는 것이 바뀌었다고 메인에 알린다. MCP 도구가 이걸 읽는다. */
  reportView(projectId: string, view: ProjectView): void
  /** 새 버전을 스스로 확인할지 */
  setUpdateCheckEnabled(enabled: boolean): void
  getUpdateStatus(): Promise<UpdateStatus>
  /**
   * 메인 → 렌더러. 확인 결과는 **이 길로만** 온다 — 두 길이면 어느 쪽이 최신인지 다툰다.
   */
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void
  /** 지금 확인. 결과는 onUpdateStatus 로 온다. */
  checkUpdate(): void
  /** 이 기계에 맞는 설치 파일을 기본 브라우저로 연다 (스스로 설치할 수 없는 자리에서) */
  openUpdateDownload(): void
  /** 받아서 설치 준비까지. 진행은 onUpdateStatus 의 install 로 온다. */
  installUpdate(): void
  /** 받아 둔 것으로 지금 갈아 끼운다 — 앱이 꺼졌다 새 버전으로 다시 뜬다 */
  restartForUpdate(): void
  /** 메뉴에서 환경설정을 골랐다 */
  onOpenSettings(listener: () => void): () => void
  /** 메뉴에서 "여러 프로젝트에 보내기" 를 골랐다 */
  onOpenBroadcast(listener: () => void): () => void

  /**
   * 그 프로젝트 폴더에서 뭔가 바뀌었다.
   *
   * 무엇이 바뀌었는지는 오지 않는다 — 받은 쪽이 필요한 만큼 다시 읽는다.
   */
  onFilesChanged(listener: (projectId: string) => void): () => void

  /** 루트 기준 상대경로. 루트 자신은 빈 문자열이다. */
  readDir(projectId: string, path: string): Promise<FileEntry[]>
  readFile(projectId: string, path: string): Promise<ReadFileResult>
  writeFile(
    projectId: string,
    path: string,
    text: string,
    expectedMtimeMs: number,
  ): Promise<WriteFileResult>
  /** 파일이나 폴더를 새로 만든다 */
  createEntry(projectId: string, path: string, isDirectory: boolean): Promise<CreateResult>
  renameEntry(projectId: string, fromPath: string, toPath: string): Promise<CreateResult>
  /** 휴지통으로 보낸다. 지우지 않는다. */
  trashEntry(projectId: string, path: string): Promise<CreateResult>
  /** 뷰어가 못 여는 파일을 OS 기본 앱으로 넘긴다. 열지 못하면 false. */
  openExternal(projectId: string, path: string): Promise<boolean>
  /** 파일 관리자에서 그 파일을 골라 보여준다 */
  revealEntry(projectId: string, path: string): Promise<boolean>
  listFiles(projectId: string): Promise<FileListResult>
  searchText(projectId: string, query: string): Promise<SearchResult>

  /** claude 로 연 프로젝트의 대화 목록. 다른 CLI 면 빈 목록이다. */
  historyList(projectId: string): Promise<HistoryEntry[]>

  /**
   * 끌어다 놓거나 붙여넣은 파일의 실제 경로. 디스크에 없으면(스크린샷 등) 빈 문자열.
   *
   * Electron 32 부터 `File.path` 가 없어져 preload 의 webUtils 로만 알 수 있다.
   */
  pathForFile(file: File): string
  /** 클립보드 이미지를 임시 파일로 내리고 그 경로를 준다. 못 쓰면 null. */
  saveImage(bytes: Uint8Array, ext: string): Promise<string | null>

  gitState(projectId: string): Promise<GitState>
  /** 파일 하나의 변경 내용 (통일 diff). 추적 안 되는 파일은 전부 추가된 줄로 온다. */
  gitDiff(projectId: string, path: string, untracked: boolean): Promise<DiffResult>

  /**
   * 그 프로젝트에서 고른 CLI(`'cli'`) 나 로그용 셸(`'shell'`) 을 띄운다.
   * 이미 떠 있으면 새로 시작한다.
   * 못 띄운 사유를 돌려준다(실행 파일 없음 등). null 이면 떴다는 뜻이다.
   */
  startTerminal(
    projectId: string,
    kind: PtyKind,
    cols: number,
    rows: number,
    /** 이어서 열 claude 세션 id. 주면 그 대화로 시작한다. **`'cli'` 에서만 쓴다.** */
    resumeId?: string,
  ): Promise<string | null>
  sendInput(projectId: string, kind: PtyKind, data: string): void
  resize(projectId: string, kind: PtyKind, cols: number, rows: number): void
  onData(listener: (projectId: string, kind: PtyKind, chunk: string) => void): () => void
  onExit(listener: (projectId: string, kind: PtyKind, code: number) => void): () => void
  /**
   * 그 터미널이 일하는 중인지. 출력이 흐르는지로만 보는 **근사치**다 —
   * 출력 없이 오래 생각하는 구간은 대기로 온다.
   *
   * **`'cli'` 에서만 온다.** 셸이 바쁜 것은 알릴 일이 아니라 kind 를 싣지 않는다.
   */
  onActivity(listener: (projectId: string, busy: boolean) => void): () => void
}
