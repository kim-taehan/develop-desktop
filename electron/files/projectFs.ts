import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import type {
  CreateResult,
  FileEntry,
  ReadFileResult,
  WriteFileResult,
} from '../../shared/ipc/types'

// 프로젝트 루트 아래의 파일만 읽고 쓴다.
//
// **경계는 realpath 로 판정한다.** `..` 을 붙였거나 심링크가 밖을 가리키면
// 문자열 비교만으로는 통과해 버린다. 렌더러가 우리 코드라도 경계는 여기 한 곳에서
// 지킨다 — 부르는 자리마다 검사하면 언젠가 한 군데를 빠뜨린다.

/** 트리에서 걸러 낼 디렉터리. 열어 봐야 소득이 없고 항목만 많다. */
const SKIP = new Set(['.git', 'node_modules', 'dist', 'dist-electron', '.DS_Store', '.omc'])

/** 이보다 큰 파일은 열지 않는다 */
const MAX_FILE_BYTES = 512 * 1024

interface Resolved {
  /** realpath 로 정규화한 루트. 상대경로를 다시 만들 때도 이걸 쓴다 — 원래 루트로
   *  계산하면 심링크 경유(macOS 의 /tmp 등)에서 `../..` 가 섞인 경로가 나온다. */
  root: string
  target: string
}

/**
 * 루트 안의 절대경로로 바꾼다. 밖으로 나가면 null.
 *
 * 대상이 아직 없을 수 있다 (`a/b/c.ts` 를 한 번에 만드는 경우). 그래서 **있는 조상까지
 * 거슬러 올라가** 그 조상을 realpath 로 확인하고, 없는 나머지를 도로 이어 붙인다.
 * 한 단계만 올라가면 `a/b/c.ts` 처럼 두 단계가 없는 경로를 거부하게 된다.
 */
export async function resolveInside(root: string, relativePath: string): Promise<Resolved | null> {
  let realRoot: string
  try {
    realRoot = await realpath(root)
  } catch {
    return null
  }

  const target = resolve(realRoot, relativePath)
  const missing: string[] = []
  let existing = target

  for (;;) {
    try {
      const real = await realpath(existing)
      // 있는 조상이 루트 안이어야 한다 — 심링크가 밖을 가리키면 여기서 걸린다
      if (!isInside(realRoot, real)) return null
      return { root: realRoot, target: missing.length === 0 ? real : join(real, ...missing) }
    } catch {
      const parent = resolve(existing, '..')
      // 파일시스템 꼭대기까지 갔다 — 루트 안이 아니라는 뜻이다
      if (parent === existing) return null
      missing.unshift(basename(existing))
      existing = parent
    }
  }
}

function isInside(root: string, candidate: string): boolean {
  if (candidate === root) return true
  return candidate.startsWith(root.endsWith(sep) ? root : root + sep)
}

/** 대화에 넣는 경로는 플랫폼과 무관하게 / 로 쓴다 */
function toPosix(path: string): string {
  return path.split(sep).join('/')
}

/**
 * 디렉터리 한 단계만 읽는다. 하위는 펼칠 때 다시 요청한다.
 *
 * 돌려주는 `path` 는 루트 기준 상대경로다 — 화면이 절대경로를 들고 있으면
 * 경계 판정을 화면이 하게 된다.
 */
export async function readDirEntries(root: string, relativePath: string): Promise<FileEntry[]> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return []

  let dirents
  try {
    dirents = await readdir(resolved.target, { withFileTypes: true })
  } catch {
    return []
  }

  return dirents
    .filter((dirent) => !SKIP.has(dirent.name))
    .map((dirent) => ({
      name: dirent.name,
      path: toPosix(relative(resolved.root, join(resolved.target, dirent.name))),
      isDirectory: dirent.isDirectory(),
    }))
    .sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
      return a.name.localeCompare(b.name)
    })
}

/**
 * 파일 하나를 텍스트로 읽는다.
 *
 * 바이너리는 거부한다 — 화면에 깨진 글자를 쏟아내는 것보다 못 연다고 말하는 게 낫다.
 */
export async function readTextFile(root: string, relativePath: string): Promise<ReadFileResult> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return { ok: false, reason: 'not_allowed' }
  const target = resolved.target

  try {
    const info = await stat(target)
    if (!info.isFile()) return { ok: false, reason: 'not_allowed' }
    if (info.size > MAX_FILE_BYTES) return { ok: false, reason: 'too_large' }

    const buffer = await readFile(target)
    // NUL 바이트는 텍스트에 나오지 않는다 — 있으면 바이너리로 본다
    if (buffer.includes(0)) return { ok: false, reason: 'binary' }
    // mtime 을 함께 준다 — 저장할 때 그 사이 바뀌었는지 판단하는 근거다
    return { ok: true, text: buffer.toString('utf8'), mtimeMs: info.mtimeMs }
  } catch {
    return { ok: false, reason: 'unreadable' }
  }
}

/**
 * 파일이나 폴더를 새로 만든다.
 *
 * 이미 있으면 만들지 않는다 — 같은 이름이 있는 줄 모르고 만들었는데 덮어쓰면
 * 그 파일이 사라진다. "이미 있다" 고 말하는 편이 낫다.
 */
export async function createEntry(
  root: string,
  relativePath: string,
  isDirectory: boolean,
): Promise<CreateResult> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return { ok: false, reason: 'not_allowed' }

  try {
    if (existsSync(resolved.target)) return { ok: false, reason: 'exists' }

    if (isDirectory) {
      await mkdir(resolved.target, { recursive: true })
    } else {
      // 중간 폴더가 없으면 만들어 준다 — `a/b/c.ts` 를 한 번에 만들 수 있게
      await mkdir(dirname(resolved.target), { recursive: true })
      // wx: 그 사이에 누가 만들었으면 덮지 않고 실패한다
      await writeFile(resolved.target, '', { flag: 'wx' })
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/** 이름을 바꾸거나 옮긴다. 둘 다 루트 안이어야 한다. */
export async function renameEntry(
  root: string,
  fromPath: string,
  toPath: string,
): Promise<CreateResult> {
  const from = await resolveInside(root, fromPath)
  const to = await resolveInside(root, toPath)
  if (from === null || to === null) return { ok: false, reason: 'not_allowed' }

  try {
    if (existsSync(to.target)) return { ok: false, reason: 'exists' }
    await mkdir(dirname(to.target), { recursive: true })
    await rename(from.target, to.target)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/**
 * 파일을 덮어쓴다.
 *
 * 읽은 뒤 남이 고쳤으면 거부한다 — claude 도 같은 파일을 고치므로,
 * 확인 없이 덮으면 그 작업을 조용히 지운다.
 */
export async function writeTextFile(
  root: string,
  relativePath: string,
  text: string,
  expectedMtimeMs: number,
): Promise<WriteFileResult> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return { ok: false, reason: 'not_allowed' }
  const target = resolved.target

  try {
    const before = await stat(target)
    if (!before.isFile()) return { ok: false, reason: 'not_allowed' }
    // mtime 은 우리가 준 값이 그대로 돌아온 것이라 오차가 없다. 여기서 오차를 허용하면
    // "읽은 직후 claude 가 고친" 경우(같은 밀리초)를 놓쳐 그 작업을 덮어쓴다.
    if (before.mtimeMs !== expectedMtimeMs) return { ok: false, reason: 'stale' }

    await writeFile(target, text, 'utf8')
    const after = await stat(target)
    return { ok: true, mtimeMs: after.mtimeMs }
  } catch {
    return { ok: false, reason: 'unwritable' }
  }
}
