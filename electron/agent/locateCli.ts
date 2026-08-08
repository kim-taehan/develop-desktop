import { accessSync, constants, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { CliKind } from '../../shared/cli'

// CLI 실행 파일을 찾는다.
//
// macOS GUI 앱은 셸 PATH 를 상속하지 않는다 — `which` 로는 못 찾으므로 후보를 훑는다.
// 환경변수로 덮어쓸 수 있다: DEVDESK_CLAUDE_PATH / DEVDESK_OPENCODE_PATH / DEVDESK_CODEX_PATH.

/** 홈 기준 후보 디렉터리 (설치 경로가 셸 PATH 에만 등록되는 경우가 많다) */
const HOME_DIRS = ['.local/bin', '.bun/bin', '.claude/local', '.npm-global/bin']
const SYSTEM_DIRS = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']

function isExecutable(path: string): boolean {
  try {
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

/** 못 찾으면 undefined. 부르는 쪽이 사용자에게 알린다. */
export function locateCli(kind: CliKind): string | undefined {
  const override = process.env[`DEVDESK_${kind.toUpperCase()}_PATH`]
  if (override) return isExecutable(override) ? override : undefined

  const home = homedir()
  for (const directory of HOME_DIRS) {
    const path = join(home, directory, kind)
    if (isExecutable(path)) return path
  }
  for (const directory of SYSTEM_DIRS) {
    const path = join(directory, kind)
    if (isExecutable(path)) return path
  }
  return fromNvm(kind)
}
