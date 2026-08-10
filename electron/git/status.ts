import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { EMPTY_GIT_STATE, type GitFileStatus, type GitState } from '../../shared/git/state'
import { describeFailure, runGit } from './run'
import { t } from '../../shared/i18n/messages'

// `git status` 와 `git diff --numstat` 을 읽어 화면이 그릴 모양으로 만든다.
//
// status 는 `--porcelain=v1 -z --branch -uall` 로 부른다.
//   -z       NUL 구분. 없으면 git 이 파일명을 따옴표로 감싸고 이스케이프해서
//            줄바꿈·따옴표·한글이 든 이름을 되돌릴 수 없다.
//   --branch 브랜치·ahead/behind 를 같은 호출에서 받는다. 나누면 두 값이 서로 다른
//            시점을 가리킬 수 있다.
//   -uall    추적 안 되는 폴더를 펼친다. 기본값은 `src/` 한 줄로 접는데, 접힌 폴더는
//            열어 볼 수가 없다. .gitignore 는 그대로 지켜진다.
//
// **`git fetch` 는 하지 않는다.** 네트워크를 타는 호출을 상태 조회에 섞으면
// 패널을 열 때마다 멎는다.

/** 새 파일의 줄 수를 셀 때의 상한. 이보다 크면 세지 않는다. */
const MAX_COUNT_BYTES = 2 * 1024 * 1024

export async function readGitState(root: string): Promise<GitState> {
  const status = await runGit(
    ['status', '--porcelain=v1', '-z', '--branch', '-uall'],
    root,
  )

  if (status.failed !== undefined) {
    return { ...EMPTY_GIT_STATE, error: describeFailure(status.failed) }
  }
  if (status.code !== 0) {
    // 저장소가 아닌 것은 오류가 아니다 — 패널이 "git 저장소가 아닙니다" 를 그린다
    if (status.stderr.includes('not a git repository')) return { ...EMPTY_GIT_STATE }
    return { ...EMPTY_GIT_STATE, isRepo: true, error: status.stderr.trim() || t('git status failed') }
  }

  const state = parseStatus(status.stdout)

  // 줄 수는 따로 받는다. 실패해도 목록은 보여준다 — 막대만 없을 뿐이다.
  const counts = await readCounts(root)
  for (const file of state.files) {
    const count = counts.get(file.path)
    if (count !== undefined) {
      file.added = count.added
      file.removed = count.removed
    } else if (file.status === 'untracked') {
      // 추적 안 되는 파일은 diff 에 안 나온다 — 통째로 새로 생긴 줄이다
      file.added = await countLines(join(root, file.path))
    }
  }

  return state
}

/** 화면이 쓰는 한 줄짜리 목록으로 만든다 */
export function parseStatus(stdout: string): GitState {
  const state: GitState = { ...EMPTY_GIT_STATE, isRepo: true, files: [] }
  const parts = stdout.split('\0')

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index]
    if (part === undefined || part === '') continue

    if (part.startsWith('## ')) {
      applyBranch(state, part.slice(3))
      continue
    }

    // "XY path" — 코드 두 글자 다음에 공백 하나
    const x = part.charAt(0)
    const y = part.charAt(1)
    const path = part.slice(3)
    if (path === '') continue

    // 이름 바뀜은 -z 에서 **두 항목**으로 온다 — 새 이름 다음 조각이 옛 이름이다
    let oldPath: string | undefined
    if (x === 'R' || x === 'C') {
      index += 1
      oldPath = parts[index]
    }

    state.files.push({
      path,
      status: statusOf(x, y),
      ...(oldPath !== undefined && oldPath !== '' ? { oldPath } : {}),
      added: 0,
      removed: 0,
    })
  }

  return state
}

/**
 * 한 파일의 상태를 하나로 정한다.
 *
 * git 은 담긴 것(X)과 안 담긴 것(Y)을 따로 알려주지만 이 패널은 나누지 않는다.
 * 더 큰 사건을 남긴다 — 충돌 > 삭제 > 새로 생김 > 이름 바뀜 > 수정.
 */
function statusOf(x: string, y: string): GitFileStatus {
  if (x === '?' && y === '?') return 'untracked'
  if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) {
    return 'conflicted'
  }
  if (x === 'D' || y === 'D') return 'deleted'
  if (x === 'A') return 'added'
  if (x === 'R' || x === 'C') return 'renamed'
  return 'modified'
}

interface Count {
  added: number
  removed: number
}

/**
 * HEAD 기준 줄 증감. 담긴 것과 안 담긴 것을 합친 값이라 목록의 한 줄과 짝이 맞는다.
 *
 * `--numstat -z` 는 `추가\t삭제\t경로\0` 인데, **이름이 바뀐 파일만 셋으로 온다**:
 * `추가\t삭제\t\0옛이름\0새이름\0`. 이걸 모르면 그 뒤가 통째로 어긋난다.
 */
async function readCounts(root: string): Promise<Map<string, Count>> {
  const counts = new Map<string, Count>()
  const result = await runGit(['diff', '--numstat', '-z', 'HEAD', '--'], root)
  // 커밋이 하나도 없으면 HEAD 가 없다 — 그때는 막대 없이 목록만 보여준다
  if (result.failed !== undefined || result.code !== 0) return counts

  const parts = result.stdout.split('\0')
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index]
    if (part === undefined || part === '') continue

    const [added, removed, path] = part.split('\t')
    if (added === undefined || removed === undefined) continue

    let target = path
    if (target === '') {
      // 이름 바뀜: 다음 둘이 옛 이름·새 이름이다. 새 이름으로 센다.
      index += 2
      target = parts[index]
    }
    if (target === undefined || target === '') continue

    counts.set(target, { added: toNumber(added), removed: toNumber(removed) })
  }
  return counts
}

/** 바이너리는 '-' 로 온다 — 셀 수 없다는 뜻이라 0 으로 둔다 */
function toNumber(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

async function countLines(path: string): Promise<number> {
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > MAX_COUNT_BYTES) return 0
    const buffer = await readFile(path)
    if (buffer.includes(0)) return 0 // 바이너리
    const text = buffer.toString('utf8')
    if (text === '') return 0
    return text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length
  } catch {
    return 0
  }
}

/**
 * `## main...origin/main [ahead 1, behind 2]` 를 판다.
 *
 * 변형이 셋 더 있다:
 *   `## main`                        업스트림 없음
 *   `## HEAD (no branch)`            분리된 HEAD
 *   `## No commits yet on main`      커밋이 하나도 없음
 */
function applyBranch(state: GitState, line: string): void {
  const noCommits = line.match(/^No commits yet on (.+)$/)
  if (noCommits) {
    state.branch = name(noCommits[1] ?? '')
    return
  }

  if (line.startsWith('HEAD (no branch)')) {
    state.branch = null
    return
  }

  const at = line.indexOf(' [')
  const names = at === -1 ? line : line.slice(0, at)
  const tail = at === -1 ? '' : line.slice(at)

  state.branch = name(names.split('...')[0] ?? '')
  state.ahead = countIn(tail, 'ahead')
  state.behind = countIn(tail, 'behind')
}

function countIn(tail: string, key: 'ahead' | 'behind'): number {
  const match = tail.match(new RegExp(`${key} (\\d+)`))
  return match ? Number(match[1]) : 0
}

function name(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}
