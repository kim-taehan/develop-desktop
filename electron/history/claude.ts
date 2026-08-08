import { open, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import type { HistoryEntry } from '../../shared/ipc/types'

// claude 의 대화 기록을 읽는다.
//
// claude 는 세션을 `~/.claude/projects/<경로를 -로 바꾼 이름>/<세션id>.jsonl` 에 쌓는다.
// 우리가 만든 형식이 아니라 **읽기만 한다** — 쓰거나 지우지 않는다.
//
// opencode·codex 는 저장 형식이 각각 다르다. 여기서 흉내내면 셋 다 어설퍼지므로
// claude 일 때만 목록을 준다 (부르는 쪽이 가른다).

/** 목록에 올릴 최대 개수. 오래된 것까지 다 보여줘 봐야 찾지 못한다. */
const MAX_ENTRIES = 40

/**
 * 제목을 찾으려고 읽는 앞부분. 세션 파일은 수 MB 까지 커지므로 통째로 읽지 않는다.
 * 첫 사용자 메시지는 늘 앞쪽에 있다.
 */
const HEAD_BYTES = 64 * 1024

/** 제목 길이. 목록 한 줄에 들어갈 만큼만. */
const TITLE_MAX = 80

/**
 * claude 가 쓰는 폴더 이름. 영숫자가 아닌 글자를 전부 `-` 로 바꾼다.
 *
 * 이 규칙은 **되돌릴 수 없다** — `a/b` 와 `a-b` 가 같은 이름이 된다.
 * 그래서 폴더를 찾은 뒤 파일 안의 cwd 로 한 번 더 확인한다.
 */
function encodePath(root: string): string {
  return root.replace(/[^a-zA-Z0-9]/g, '-')
}

export function historyDir(root: string): string {
  return join(homedir(), '.claude', 'projects', encodePath(root))
}

export async function readHistory(root: string): Promise<HistoryEntry[]> {
  const dir = historyDir(root)

  let names: string[]
  try {
    names = (await readdir(dir)).filter((name) => name.endsWith('.jsonl'))
  } catch {
    return [] // 이 프로젝트에서 claude 를 쓴 적이 없다
  }

  const entries: HistoryEntry[] = []
  for (const name of names) {
    const entry = await readOne(join(dir, name), root)
    if (entry !== null) entries.push(entry)
  }

  return entries.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_ENTRIES)
}

async function readOne(path: string, root: string): Promise<HistoryEntry | null> {
  let head: string
  let updatedAt: number
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size === 0) return null
    updatedAt = info.mtimeMs

    const file = await open(path, 'r')
    try {
      const buffer = Buffer.alloc(Math.min(HEAD_BYTES, info.size))
      await file.read(buffer, 0, buffer.length, 0)
      head = buffer.toString('utf8')
    } finally {
      await file.close()
    }
  } catch {
    return null
  }

  let belongsHere = false
  let title: string | null = null

  // 마지막 줄은 잘려 있을 수 있다 — JSON 파싱이 실패하면 그냥 건너뛴다
  for (const line of head.split('\n')) {
    if (line === '') continue

    let record: unknown
    try {
      record = JSON.parse(line)
    } catch {
      continue
    }
    if (record === null || typeof record !== 'object') continue
    const source = record as Record<string, unknown>

    // 폴더 이름만 믿지 않는다 (위의 되돌릴 수 없는 규칙 때문)
    if (typeof source['cwd'] === 'string') {
      if (source['cwd'] !== root) return null
      belongsHere = true
    }

    if (title === null && source['type'] === 'user') {
      title = titleOf(source['message'])
    }

    if (belongsHere && title !== null) break
  }

  if (!belongsHere || title === null) return null

  return {
    sessionId: basenameWithoutExtension(path),
    title,
    updatedAt,
  }
}

/**
 * 사용자 메시지에서 제목 한 줄을 만든다.
 *
 * `<command-name>` 같은 껍데기는 걷어낸다 — 그것만 있는 메시지는 어느 대화인지
 * 알려주지 못한다. 걷어내고 남는 것이 없으면 null 을 주고, 부르는 쪽이 다음
 * 메시지를 본다.
 */
function titleOf(message: unknown): string | null {
  if (message === null || typeof message !== 'object') return null
  const content = (message as Record<string, unknown>)['content']

  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content
            .map((part) =>
              part !== null && typeof part === 'object' && typeof (part as Record<string, unknown>)['text'] === 'string'
                ? ((part as Record<string, unknown>)['text'] as string)
                : '',
            )
            .join(' ')
        : ''

  const cleaned = text
    // 명령 실행·시스템 알림 같은 껍데기는 제목이 아니다
    .replace(/<[^>]+>[\s\S]*?<\/[^>]+>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (cleaned === '') return null
  return cleaned.length > TITLE_MAX ? `${cleaned.slice(0, TITLE_MAX)}…` : cleaned
}

// 여기 오는 것은 join() 이 만든 **OS 경로**다 — 윈도우에서는 구분자가 `\` 라
// '/' 로 자르면 전체 경로가 그대로 남고 sessionId 가 경로가 되어 --resume 이 죽는다.
function basenameWithoutExtension(path: string): string {
  return basename(path, '.jsonl')
}
