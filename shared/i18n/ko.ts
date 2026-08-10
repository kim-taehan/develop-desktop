// 한국어 번역. 키는 영어 원문 그대로. 없는 키는 messages.t() 가 영어로 폴백한다.
// 화면 문구만 — 코드·로그·프로토콜·경로는 넣지 않는다.
//
// **설정 창 전체**가 여기 있다. 그 밖의 화면(사이드바·깃·탭·터미널)은 아직 안 옮겼고,
// 폴백으로 영어가 나온다 — 옮길 때 여기에 줄을 더하면 된다.
//
// `{0}` 은 tf() 가 값을 끼우는 자리다. 번역문에서 **자리를 옮겨도 된다** — 어순이
// 다른 언어를 위해 문장을 통째로 키로 두었다.

export const ko: Record<string, string> = {
  // 설정 창 뼈대
  Settings: '설정',
  'Settings categories': '설정 분류',
  Close: '닫기',

  // 분류 이름 (왼쪽 목록 = 오른쪽 제목)
  Display: '화면',
  Notifications: '알림',
  CLI: 'CLI',
  Advanced: '고급',
  Updates: '업데이트',

  // 화면
  'UI theme': 'UI 테마',
  'Your choice persists across restarts. The terminal background follows it too.':
    '고른 색이 다음 실행에도 남습니다. 터미널 배경도 함께 따라갑니다.',
  Dark: '다크',
  'Paper white': '페이퍼 화이트',
  'Warm ivory': '웜 아이보리',
  Dracula: '드라큘라',
  Graphite: '그라파이트',
  Nord: '노르드',
  Slate: '슬레이트',
  'Solarized dark': '솔라라이즈드 다크',
  'Default. A dark theme with a blue cast': '기본값. 푸른 기가 도는 다크',
  'Pure white background. Crisp in bright rooms': '순백 배경. 밝은 곳에서 또렷합니다',
  'Warm ivory with teal accents. Easy on the eyes': '따뜻한 아이보리 + 틸 강조. 눈 피로가 적습니다',
  'A bold dark theme with purple accents': '보라 강조의 개성파 다크',
  'A calm gray-toned dark with muted saturation': '채도를 누른 차분한 그레이 톤 다크',
  'Arctic blue-gray dark (Nord)': '북유럽풍 블루그레이 다크 (Nord)',
  'Cool gray light — the bright counterpart of Graphite': '쿨 그레이 라이트. 그라파이트의 밝은 짝',
  'The classic Solarized dark on a deep teal background': '청록 배경의 고전 솔라라이즈드 다크',
  'UI language': 'UI 언어',
  'The interface text changes as soon as you choose.': '고르는 즉시 화면 문구가 바뀝니다.',

  // 알림
  'Task completion alerts': '작업 완료 알림',
  'Alerts you when work finishes in a tab you are not watching. It only judges by whether output is flowing, so a long pause for thinking can look like completion.':
    '안 보는 탭의 작업이 끝나면 알립니다. 출력이 흐르는지로만 판단하는 근사치라, 오래 생각하는 구간을 끝난 것으로 볼 수 있습니다.',

  // CLI
  'Default CLI': '기본 CLI',
  'The CLI preselected when you open a new folder. Projects already open are unaffected.':
    '새 폴더를 열 때 미리 고를 CLI. 이미 연 프로젝트는 그대로입니다.',

  // 고급
  'Skip permissions': '퍼미션 건너뛰기',
  'Starts Claude Code with --dangerously-skip-permissions. It asks before neither editing files nor running commands. Applies to terminals started from now on; sessions already running are unaffected.':
    'Claude Code 를 --dangerously-skip-permissions 로 띄웁니다. 파일 수정도 명령 실행도 묻지 않습니다. 다음에 시작하는 터미널부터 적용되고, 지금 돌고 있는 것은 그대로입니다.',
  'App control tools (MCP)': '앱 조작 도구 (MCP)',
  'Lets Claude Code open this app’s files on screen. When on, one server listens on 127.0.0.1 only; when off, that port closes. The tools attach to terminals started from now on.':
    'Claude Code 가 이 앱의 파일을 화면에 열 수 있게 합니다. 켜면 127.0.0.1 에만 들리는 서버가 하나 뜨고, 끄면 그 포트도 닫힙니다. 다음에 시작하는 터미널부터 도구가 붙습니다.',

  // 업데이트
  'Checks GitHub releases at startup and every 4 hours. It neither downloads nor replaces on its own — press the button and it fetches and swaps then.':
    '실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 저절로 받지도 바꾸지도 않습니다 — 누르면 그때 받아서 갈아 끼웁니다.',
  'Checks GitHub releases at startup and every 4 hours. It only tells you and never replaces itself — press download and your browser fetches the installer for this machine.':
    '실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 알리기만 하고 스스로 바꾸지 않습니다 — 내려받기를 누르면 브라우저가 이 기계에 맞는 설치 파일을 받습니다.',
  'Version {0} is ready — it will be swapped in the next time you quit':
    '새 버전 {0} 준비됨 — 다음에 끄면 갈아 끼웁니다',
  'New version {0} — you are on {1}': '새 버전 {0} — 지금은 {1}',
  'Could not check: {0}': '확인하지 못했습니다: {0}',
  'Version {0}': '버전 {0}',
  'Version {0} — up to date': '버전 {0} — 최신입니다',
  'Could not install: {0}': '설치하지 못했습니다: {0}',
  'Restart now': '지금 재시작',
  Later: '나중에',
  'Download and install {0}': '{0} 내려받아 설치',
  'Try again': '다시 시도',
  'Download in browser': '브라우저로 받기',
  'Download {0}': '{0} 내려받기',
  'Checking…': '확인 중…',
  'Check now': '지금 확인',
  'Downloading…': '받는 중…',
  'If you downloaded it in a browser, run this once to open it':
    '브라우저로 받았다면 한 번 실행해야 열립니다',
  Copied: '복사됨',
  Copy: '복사',
  'Check for new versions automatically': '새 버전을 스스로 확인',

  // 터미널
  '[claude exited — exit {0}] · Press Enter to start a new session':
    '[claude 종료 — exit {0}] · Enter 를 누르면 새로 시작합니다',
  '[shell exited — exit {0}] · Press Enter to start a new session':
    '[셸 종료 — exit {0}] · Enter 를 누르면 새로 시작합니다',

  // 셸 드로어
  Shell: '셸',
  '⌘↑ back to the main pane': '⌘↑ 본문으로',
  'Close the shell drawer': '셸 칸 접기',
  'Resize the shell drawer': '셸 칸 높이 조절',

  // 앱 전체 (사이드바·탭·깃·검색·파일·메뉴)
  'Version {0} is available — you can install it from Settings (⌘,)':
    '새 버전 {0} 이 나왔습니다 — 설정(⌘,)에서 설치할 수 있습니다',
  'Sent to {0} projects': '{0}개 프로젝트에 보냈습니다',
  '{0} (diff)': '{0} (변경)',
  'Which folder do you want to work in?': '어느 폴더에서 일할까요?',
  'Set as default': '기본값으로',
  'Open folder': '폴더 열기',
  'Back to what I was doing': '지금 화면으로 돌아가기',
  'No projects yet. Folders you open collect here.': '아직 연 프로젝트가 없습니다. 폴더를 열면 여기에 쌓입니다.',
  'Filter by name or path': '이름이나 경로로 거르기',
  'Filter recent projects': '최근 프로젝트 거르기',
  'Nothing matches that filter.': '거른 결과가 없습니다.',
  Favorites: '즐겨찾기',
  Recent: '최근',
  'Could not open {0}': '{0} 을(를) 열지 못했습니다',
  'Revealed {0} in the file manager': '파일 관리자에서 {0} 을(를) 찾았습니다',
  'Opened {0} in its default app': '{0} 을(를) 기본 앱으로 열었습니다',
  'Remove from favorites': '즐겨찾기 해제',
  'Add to favorites': '즐겨찾기',
  'Resize sidebar': '사이드바 폭 조절',
  'No changes to show': '보여줄 변경이 없습니다',
  'Find in terminal': '터미널에서 찾기',
  'Previous (⇧Enter)': '이전 (⇧Enter)',
  'Next (Enter)': '다음 (Enter)',
  'Close (Esc)': '닫기 (Esc)',
  '▼ Show {0} more lines': '▼ 나머지 {0}줄 더 보기',
  'New file…': '새 파일…',
  'New folder…': '새 폴더…',
  'Rename…': '이름 변경…',
  'Move to Trash': '휴지통으로',
  'Loading…': '읽는 중…',
  'File tree': '파일 트리',
  'No files': '파일이 없습니다',
  'Contains changed files': '이 안에 바뀐 파일이 있습니다',
  'Insert path into the CLI': 'CLI 에게 경로 넣기',
  'Find a file': '파일 찾기',
  'File name': '파일 이름',
  'Scanning files…': '파일을 훑는 중…',
  'No matching files': '맞는 파일이 없습니다',
  'Too many files — only some were scanned': '파일이 너무 많아 일부만 훑었습니다',
  'Project tabs': '프로젝트 탭',
  '{0}\n⌘{1} · ⌘←→ to switch': '{0}\n⌘{1} · ⌘←→ 로 이동',
  Working: '작업 중',
  'Close tab (quits claude too)': '탭 닫기 (claude 도 함께 종료)',
  'Open project…': '프로젝트 열기…',
  'Project name': '프로젝트 이름',
  'Close others': '나머지 모두 닫기',
  'Close to the left': '왼쪽 모두 닫기',
  'Close to the right': '오른쪽 모두 닫기',
  'Scroll tabs left': '왼쪽 탭 보기',
  'Editor tabs': '본문 탭',
  Unsaved: '저장 안 됨',
  'Scroll tabs right': '오른쪽 탭 보기',
  'Could not draw the screen': '화면을 그리지 못했습니다',
  'Unknown error': '알 수 없는 오류',
  'Your work in progress is untouched. Reloading brings you back to where you were.':
    '진행 중인 작업은 그대로입니다. 다시 불러오면 하던 자리로 돌아갑니다.',
  Details: '자세한 내용',
  Reload: '다시 불러오기',
  'Search contents': '내용 검색',
  'Text to find': '찾을 내용',
  'Type what you want to find': '찾을 내용을 입력하세요',
  'Type at least {0} characters': '{0}글자 이상 입력하세요',
  'Searching…': '찾는 중…',
  'Nothing found': '찾지 못했습니다',
  '{0} hits': '{0}곳',
  'Many results — showing only some': '결과가 많아 일부만 보여줍니다',
  'Not a git repository.': 'git 저장소가 아닙니다.',
  'detached HEAD': '분리된 HEAD',
  'Refresh (commits made by the CLI do not show up on their own)':
    '다시 읽기 (CLI 가 커밋한 것은 자동으로 안 보인다)',
  'No changed files.': '변경된 파일이 없습니다.',
  '{0} more not shown': '{0}개는 보여주지 않았습니다',
  'Send to several projects': '여러 프로젝트에 보내기',
  'Instruction to send (one line)': '보낼 지시 (한 줄)',
  'Instruction to send': '보낼 지시',
  'Send to {0}': '{0}곳에 보내기',
  Cancel: '취소',
  'Only available for projects opened with claude.': 'claude 로 연 프로젝트에서만 볼 수 있습니다.',
  'No conversations in this folder yet.': '이 폴더에서 나눈 대화가 없습니다.',
  '{0}\n\nPicking this restarts the terminal from that conversation':
    '{0}\n\n고르면 지금 터미널이 이 대화로 다시 시작합니다',
  'just now': '방금',
  '{0}m ago': '{0}분 전',
  '{0}h ago': '{0}시간 전',
  '{0}d ago': '{0}일 전',
  Name: '이름',
  Preview: '미리보기',
  Source: '원문',
  '{0} lines': '{0}줄',
  'The file changed in the meantime, so autosave stopped — close the tab and reopen it to check':
    '파일이 그 사이 바뀌어 자동 저장을 멈췄습니다 — 탭을 닫고 다시 열어 확인하세요',
  'About {0}': '{0}에 관하여',
  'Check for Updates…': '업데이트 확인…',
  'Settings…': '설정…',
  Services: '서비스',
  'Hide {0}': '{0} 가리기',
  'Hide Others': '다른 항목 가리기',
  'Show All': '모두 보기',
  'Quit {0}': '{0} 종료',
  File: '파일',
  'Send to Several Projects…': '여러 프로젝트에 보내기…',
  Modified: '수정됨',
  Added: '새로 담김',
  Deleted: '삭제됨',
  Renamed: '이름 바뀜',
  Untracked: '새 파일',
  Conflicted: '충돌',
  'Cannot create it here': '이 자리에는 만들 수 없습니다',
  'Something with that name already exists': '같은 이름이 이미 있습니다',
  'That did not work': '하지 못했습니다',
  'This file cannot be opened': '이 파일은 열 수 없습니다',
  'Could not read it': '읽지 못했습니다',
  'Too large to open (over 512KB)': '너무 커서 열 수 없습니다 (512KB 초과)',
  'Not a text file': '텍스트 파일이 아닙니다',
  'This file cannot be saved': '이 파일은 저장할 수 없습니다',
  'Could not save it': '저장하지 못했습니다',
  'The file changed in the meantime — close the tab and reopen it to check':
    '파일이 그 사이 바뀌었습니다 — 탭을 닫고 다시 열어 확인하세요',
  'Could not open it': '열지 못했습니다',
  Project: '프로젝트',
  'Source control': '소스 관리',
  'Chat history': '채팅이력',

  // 메인이 내는 문구 (알림·대화상자·업데이트·깃 실패)
  'No installer matches this machine': '이 기기에 맞는 설치 파일이 없습니다',
  'This app cannot install itself': '이 앱은 스스로 설치할 수 없습니다',
  'Could not find where the app lives': '앱이 있는 자리를 찾지 못했습니다',
  'Cannot write to {0}': '{0} 에 쓸 수 없습니다',
  'Download failed ({0})': '내려받지 못했습니다 ({0})',
  'The download was empty': '내려받은 것이 비어 있습니다',
  'No app inside the downloaded file': '내려받은 파일 안에 앱이 없습니다',
  'Got {0} but expected {1}': '{1} 이어야 하는데 {0} 입니다',
  'The signature is not intact': '서명이 온전하지 않습니다',
  'GitHub responded {0}': 'GitHub 가 {0} 로 답했습니다',
  'Could not read the release info': '릴리스 정보를 읽지 못했습니다',
  'Timed out': '시간이 다 됐습니다',
  'Could not find the {0} executable. Point DEVDESK_{1}_PATH at it.':
    '{0} 실행 파일을 찾지 못했습니다. DEVDESK_{1}_PATH 로 자리를 알려주세요.',
  'Folder not found: {0}': '폴더를 찾지 못했습니다: {0}',
  'You can have at most {0} projects open. Close one first.':
    '프로젝트는 {0} 개까지 열 수 있습니다. 하나를 먼저 닫으세요.',
  'Choose a working folder': '작업할 폴더를 고르세요',
  'Click to install — you are on {0}': '눌러서 설치하세요 — 지금은 {0} 입니다',
  'Looks like the work is done': '일이 끝난 것 같습니다',
  'git status failed': 'git status 가 실패했습니다',
  'Could not read the changes': '바뀐 내용을 읽지 못했습니다',
  'Not a file': '파일이 아닙니다',
  'Too large to show': '너무 커서 보여줄 수 없습니다',
  'Gave up after {0}s': '{0}초를 기다리다 그만뒀습니다',
  'git was not found': 'git 을 찾지 못했습니다',

  Edit: '편집',
  View: '보기',
  Window: '윈도우',
}
