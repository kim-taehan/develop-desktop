import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { DEFAULT_CLI, toCliKind } from '../../shared/cli'
import type { DesktopState, ProjectRecord } from '../../shared/projects/record'

// projects.json 읽기/쓰기만 책임진다. 판단은 registry 가 한다.
//
// **영속 실패는 치명적이지 않다.** 읽기 실패는 빈 상태로 시작하고 쓰기 실패는
// 로그만 남긴다 — 탭 복원은 편의지 정확성이 아니다. 여기서 던지면 앱이 못 뜬다.

const EMPTY: DesktopState = {
  projects: [],
  openIds: [],
  activeId: null,
  defaultCli: DEFAULT_CLI,
  notifyEnabled: true,
  updateCheckEnabled: true,
  skipPermissions: false,
  mcpEnabled: false,
}

export function storePath(userDataDir: string): string {
  return join(userDataDir, 'projects.json')
}

export async function loadState(filePath: string): Promise<DesktopState> {
  let raw: string
  try {
    raw = await readFile(filePath, 'utf8')
  } catch {
    return { ...EMPTY } // 파일이 없는 첫 실행. 오류가 아니다.
  }

  try {
    return normalize(JSON.parse(raw))
  } catch (error) {
    // 손상된 파일로 앱을 못 쓰게 만들지 않는다
    console.warn(`projects.json 을 읽지 못했습니다: ${describe(error)}`)
    return { ...EMPTY }
  }
}

/**
 * 임시 파일에 쓴 뒤 자리를 바꾼다.
 *
 * 같은 파일에 곧바로 두 번 쓰면(탭을 열고 바로 즐겨찾기를 누르는 식) 두 쓰기가
 * 겹쳐 앞의 꼬리가 남은 깨진 JSON 이 된다. rename 은 원자적이라 읽는 쪽이
 * 반쯤 쓰인 파일을 보지 않는다. 겹치기 자체는 registry 가 순서를 세워 막는다.
 */
export async function saveState(filePath: string, state: DesktopState): Promise<void> {
  const temporary = `${filePath}.tmp`
  try {
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(temporary, JSON.stringify(state, null, 2), 'utf8')
    await rename(temporary, filePath)
  } catch (error) {
    console.warn(`projects.json 을 쓰지 못했습니다: ${describe(error)}`)
  }
}

/**
 * 신뢰할 수 없는 JSON 을 안전한 모양으로 되돌린다.
 * 항목 하나가 망가져도 나머지는 살린다 — 전부 버리면 목록을 잃는다.
 */
function normalize(parsed: unknown): DesktopState {
  if (parsed === null || typeof parsed !== 'object') return { ...EMPTY }
  const source = parsed as Record<string, unknown>
  const rawProjects = source['projects']

  return {
    projects: Array.isArray(rawProjects)
      ? rawProjects.map(toRecord).filter((record): record is ProjectRecord => record !== null)
      : [],
    openIds: toStringArray(source['openIds']),
    activeId: typeof source['activeId'] === 'string' ? source['activeId'] : null,
    defaultCli: toCliKind(source['defaultCli']) ?? DEFAULT_CLI,
    // 켜 둔 채로 시작한다 — 껐다는 기록이 없으면 켠 것이다
    notifyEnabled: source['notifyEnabled'] !== false,
    // 껐다는 기록이 없으면 켠 것으로 본다 (notifyEnabled 와 같은 규칙)
    updateCheckEnabled: source['updateCheckEnabled'] !== false,
    // 여기만 규칙이 반대다 — **켰다는 기록이 있을 때만** 켠다. 승인을 건너뛰는 쪽이
    // 파일이 깨졌거나 옛 버전이 쓴 파일에서 저절로 켜지면 안 된다.
    skipPermissions: source['skipPermissions'] === true,
    // 포트를 여는 쪽도 켠 기록이 있을 때만 켠다 (skipPermissions 와 같은 규칙)
    mcpEnabled: source['mcpEnabled'] === true,
  }
}

function toRecord(value: unknown): ProjectRecord | null {
  if (value === null || typeof value !== 'object') return null
  const source = value as Record<string, unknown>

  const id = source['id']
  const path = source['path']
  // id 와 path 가 없으면 가리킬 대상이 없다 — 복구할 수 없으므로 버린다
  if (typeof id !== 'string' || typeof path !== 'string') return null

  return {
    id,
    path,
    name: typeof source['name'] === 'string' ? source['name'] : path,
    favorite: source['favorite'] === true,
    // CLI 를 고르기 전에 만든 기록에는 없다 — 그때는 claude 뿐이었다
    cli: toCliKind(source['cli']) ?? DEFAULT_CLI,
    lastOpenedAt: typeof source['lastOpenedAt'] === 'number' ? source['lastOpenedAt'] : 0,
  }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
