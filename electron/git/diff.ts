import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { DiffResult } from '../../shared/ipc/types'
import { describeFailure, runGit } from './run'
import { t } from '../../shared/i18n/messages'

// 파일 하나의 변경 내용.
//
// HEAD 와 견준다 — 담긴 것과 안 담긴 것을 합친 값이라 목록의 한 줄과 짝이 맞는다.
// 추적 안 되는 파일은 git 이 아무것도 주지 않으므로 통째로 새 줄인 것처럼 만든다.

/** 이보다 큰 파일은 diff 를 만들지 않는다 — 화면이 감당하지 못한다 */
const MAX_BYTES = 2 * 1024 * 1024

export async function readDiff(
  root: string,
  path: string,
  untracked: boolean,
): Promise<DiffResult> {
  if (untracked) return newFileDiff(join(root, path))

  const result = await runGit(
    // 색·페이저를 끄고, 이름만 바뀐 경우도 내용을 보여준다
    ['diff', '--no-color', '--no-ext-diff', 'HEAD', '--', path],
    root,
  )
  if (result.failed !== undefined) return { ok: false, reason: describeFailure(result.failed) }
  if (result.code !== 0) {
    return { ok: false, reason: result.stderr.trim() || t('Could not read the changes') }
  }
  return { ok: true, patch: result.stdout }
}

/** 새로 생긴 파일 — 전부 추가된 줄로 그린다 */
async function newFileDiff(absolute: string): Promise<DiffResult> {
  try {
    const info = await stat(absolute)
    if (!info.isFile()) return { ok: false, reason: t('Not a file') }
    if (info.size > MAX_BYTES) return { ok: false, reason: t('Too large to show') }

    const buffer = await readFile(absolute)
    if (buffer.includes(0)) return { ok: false, reason: t('Not a text file') }

    const text = buffer.toString('utf8')
    const lines = text === '' ? [] : text.replace(/\n$/, '').split('\n')
    // 화면이 통일된 형식 하나만 다루도록 여기서 패치 모양으로 맞춘다
    const patch = [`@@ -0,0 +1,${lines.length} @@`, ...lines.map((line) => `+${line}`)].join('\n')
    return { ok: true, patch }
  } catch {
    return { ok: false, reason: t('Could not read it') }
  }
}
