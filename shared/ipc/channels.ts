export const IPC = {
  getState: 'state:get',
  /** 메인 → 렌더러: 목록·탭·즐겨찾기가 바뀌면 전체를 다시 보낸다 */
  stateEvent: 'state:changed',
  /** 폴더 선택 대화상자를 띄운다 */
  pickProject: 'project:pick',
  /** 경로를 알고 있을 때 (최근 목록에서 고름) */
  openProject: 'project:open',
  activateProject: 'project:activate',
  closeProject: 'project:close',
  toggleFavorite: 'project:favorite',
  renameProject: 'project:rename',
  setDefaultCli: 'project:default-cli',
  setNotifyEnabled: 'settings:notify',
  /** claude 를 승인 없이(--dangerously-skip-permissions) 띄울지 */
  setSkipPermissions: 'settings:skip-permissions',
  /** 이 앱을 조작할 MCP 서버를 띄울지 */
  setMcpEnabled: 'settings:mcp',
  /** 메인 → 렌더러: MCP 도구가 그 프로젝트의 파일을 열라고 한다 */
  openFileEvent: 'files:open-request',
  /** 렌더러 → 메인: 무엇을 보고 있는지 (열어 둔 탭·마지막으로 본 파일) */
  reportView: 'view:report',
  /** 새 버전을 스스로 확인할지 */
  setUpdateCheckEnabled: 'settings:update-check',
  updateStatus: 'update:status',
  /** 지금 확인 (설정의 버튼). 결과는 updateEvent 로만 온다. */
  checkUpdate: 'update:check',
  /** 이 기계에 맞는 설치 파일을 기본 브라우저로 연다 (스스로 설치할 수 없는 자리에서) */
  openUpdate: 'update:open',
  /** 앱이 직접 받아 설치 준비까지 한다. 진행은 updateEvent 로만 온다. */
  installUpdate: 'update:install',
  /** 받아 둔 것으로 지금 갈아 끼운다 (종료 → 교체 → 재실행) */
  restartForUpdate: 'update:restart',
  /** 메인 → 렌더러: 업데이트 확인 결과가 바뀌었다 */
  updateEvent: 'update:changed',
  /** 메인 → 렌더러: 메뉴에서 환경설정을 골랐다 */
  openSettings: 'settings:open',
  /** 지난번에 고른 테마·언어. preload 가 창이 뜨기 전에 **동기로** 한 번 받는다. */
  uiPrefs: 'ui:prefs',
  /** 테마나 언어 한 칸을 바꾼다 */
  setUiPref: 'ui:set-pref',
  /** 터미널에서 고른 글자를 클립보드에 넣는다 (⌘C). 메인의 clipboard 를 거친다. */
  copyText: 'clipboard:write',
  /** 메인 → 렌더러: 메뉴에서 "여러 프로젝트에 보내기" 를 골랐다 */
  openBroadcast: 'broadcast:open',
  /** 메인 → 렌더러: 그 프로젝트 폴더에서 뭔가 바뀌었다 */
  filesEvent: 'files:changed',
  readDir: 'files:read-dir',
  readFile: 'files:read',
  writeFile: 'files:write',
  createEntry: 'files:create',
  renameEntry: 'files:rename',
  trashEntry: 'files:trash',
  /** 뷰어가 못 여는 파일(PDF·이미지·미디어)을 OS 기본 앱으로 넘긴다 */
  openExternal: 'files:open-external',
  /** 파일 관리자에서 그 파일을 골라 보여준다 */
  revealEntry: 'files:reveal',
  listFiles: 'files:list',
  searchText: 'files:search',
  /** 클립보드에만 있는 이미지를 임시 파일로 내린다 — 경로가 있어야 CLI 가 읽는다 */
  saveImage: 'files:save-image',
  gitState: 'git:state',
  gitDiff: 'git:diff',
  historyList: 'history:list',
  termStart: 'term:start',
  /** 렌더러 → 메인 (fire-and-forget: 키 입력은 잦다) */
  termInput: 'term:input',
  termResize: 'term:resize',
  /** 메인 → 렌더러. 터미널이 여럿이므로 어느 것인지 함께 보낸다. */
  termData: 'term:data',
  termExit: 'term:exit',
  /** 그 터미널이 일하는 중인지 바뀌었다 */
  termActivity: 'term:activity',
} as const
