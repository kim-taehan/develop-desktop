import { accessSync, constants, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { CliKind } from '../../shared/cli'

// CLI 실행 파일을 찾는다.
//
// macOS GUI 앱은 셸 PATH 를 상속하지 않는다 — `which` 로는 못 찾으므로 후보를 훑는다.
// 윈도우는 반대로 PATH 를 상속하므로 PATH 를 먼저 본다.
//
// 환경변수로 덮어쓸 수 있다: DEVDESK_CLAUDE_PATH / DEVDESK_OPENCODE_PATH / DEVDESK_CODEX_PATH.

/**
 * 어떻게 띄울지.
 *
 * 경로 하나로는 부족하다 — 윈도우에서 npm 전역 설치된 CLI 는 `claude.cmd` 심인데
 * node-pty 가 쓰는 CreateProcess 는 .cmd 를 직접 실행하지 못한다. cmd.exe 를 앞에
 * 세워야 하고, 그 사실을 부르는 쪽이 알 이유는 없으므로 여기서 함께 정한다.
 */
export interface CliLaunch {
  file: string
  /** file 뒤, CLI 인자 앞에 붙는 것 */
  prefix: string[]
}

/** 홈 기준 후보 디렉터리 (설치 경로가 셸 PATH 에만 등록되는 경우가 많다) */
const HOME_DIRS = ['.local/bin', '.bun/bin', '.claude/local', '.npm-global/bin']
const SYSTEM_DIRS = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']

/** 윈도우 실행 파일 확장자. .exe 를 먼저 본다 — cmd.exe 를 안 거치는 쪽이 안전하다. */
const WIN_EXTENSIONS = ['.exe', '.cmd', '.bat']

const isWindows = process.platform === 'win32'

function isExecutable(path: string): boolean {
  try {
    // 윈도우에는 실행 비트가 없어 X_OK 가 존재 검사로 퇴화한다 — 같은 이름의
    // 디렉터리를 집지 않도록 파일인지 본다.
    if (isWindows) return statSync(path).isFile()
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * nvm 아래 설치된 것을 찾는다 (codex 가 여기 있는 경우가 흔하다).
 *
 * 노드 버전이 여럿이면 최근 것부터 본다 — 옛 버전에 남은 낡은 설치를 집지 않게.
 * nvm-windows 는 구조가 달라(`%APPDATA%\nvm\v22.0.0\claude.cmd`) 여기서 다루지 않는다
 * — 윈도우는 PATH 가 이미 그 자리를 가리킨다.
 */
function fromNvm(name: string): string | undefined {
  const versions = join(homedir(), '.nvm/versions/node')
  let entries: string[]
  try {
    entries = readdirSync(versions)
  } catch {
    return undefined
  }

  for (const version of entries.sort().reverse()) {
    const path = join(versions, version, 'bin', name)
    if (isExecutable(path)) return path
  }
  return undefined
}

/** 윈도우에서 훑을 자리. PATH 가 먼저다 — 상속받으므로 가장 정확하다. */
function windowsDirs(): string[] {
  const home = homedir()
  const appData = process.env['APPDATA']
  const localAppData = process.env['LOCALAPPDATA']

  return [
    ...(process.env['PATH'] ?? '').split(';').filter((entry) => entry !== ''),
    join(home, '.local', 'bin'), // 네이티브 설치기 → claude.exe
    join(home, '.bun', 'bin'),
    join(home, '.claude', 'local'),
    ...(appData === undefined ? [] : [join(appData, 'npm')]), // npm -g → claude.cmd
    ...(localAppData === undefined
      ? []
      : [join(localAppData, 'Microsoft', 'WinGet', 'Links')]),
  ]
}

/** 찾은 경로를 어떻게 띄울지로 바꾼다 */
function toLaunch(path: string): CliLaunch {
  if (!isWindows || path.toLowerCase().endsWith('.exe')) return { file: path, prefix: [] }
  // .cmd / .bat 은 CreateProcess 로 못 띄운다. /d 는 AutoRun 레지스트리를 건너뛰고
  // /s 는 뒤따르는 따옴표 규칙을 단순하게 만든다.
  return { file: process.env['COMSPEC'] ?? 'cmd.exe', prefix: ['/d', '/s', '/c', path] }
}

/** 못 찾으면 undefined. 부르는 쪽이 사용자에게 알린다. */
export function locateCli(kind: CliKind): CliLaunch | undefined {
  const override = process.env[`DEVDESK_${kind.toUpperCase()}_PATH`]
  // 지정한 것도 .cmd 일 수 있다 — 같은 규칙을 태운다
  if (override) return isExecutable(override) ? toLaunch(override) : undefined

  if (isWindows) {
    for (const directory of windowsDirs()) {
      for (const extension of WIN_EXTENSIONS) {
        const path = join(directory, `${kind}${extension}`)
        if (isExecutable(path)) return toLaunch(path)
      }
    }
    return undefined
  }

  const home = homedir()
  for (const directory of HOME_DIRS) {
    const path = join(home, directory, kind)
    if (isExecutable(path)) return toLaunch(path)
  }
  for (const directory of SYSTEM_DIRS) {
    const path = join(directory, kind)
    if (isExecutable(path)) return toLaunch(path)
  }

  const nvm = fromNvm(kind)
  return nvm === undefined ? undefined : toLaunch(nvm)
}
