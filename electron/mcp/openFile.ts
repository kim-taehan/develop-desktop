import { stat } from 'node:fs/promises'
import { relative } from 'node:path'
import { resolveInside } from '../files/projectFs'

// open_file 도구가 받은 인자를 화면이 쓸 수 있는 모양으로 바꾼다.
//
// 경계 판정은 **projectFs 의 resolveInside 를 그대로 쓴다.** 여기서 따로 검사하면
// 규칙이 두 벌이 되고, 심링크나 `..` 처리가 언젠가 한쪽에서만 고쳐진다.

export interface OpenTarget {
  /** 프로젝트 루트 기준 상대경로. 화면은 이 모양으로만 파일을 연다. */
  path: string
  line?: number
}

/**
 * 인자를 검사하고 루트 안의 상대경로로 바꾼다. 못 쓰는 인자는 던진다 —
 * 그 말이 그대로 모델에게 가서 다시 부를 근거가 된다.
 */
export async function openTargetOf(
  root: string,
  args: Record<string, unknown>,
): Promise<OpenTarget> {
  const asked = args['path']
  if (typeof asked !== 'string' || asked.trim() === '') {
    throw new Error('path 가 필요합니다 (프로젝트 루트 기준 상대경로)')
  }

  const resolved = await resolveInside(root, asked)
  if (resolved === null) {
    throw new Error(`프로젝트 폴더 밖이거나 없는 경로입니다: ${asked}`)
  }

  // resolveInside 는 아직 없는 경로도 통과시킨다 (파일을 만드는 쪽이 함께 쓴다).
  // 여는 쪽에서는 없는 파일이 오면 화면에 빈 오류만 남으므로 여기서 걸러 낸다.
  const info = await stat(resolved.target).catch(() => null)
  if (info === null || !info.isFile()) {
    throw new Error(`파일이 없습니다: ${asked}`)
  }

  const line = args['line']
  return {
    path: relative(resolved.root, resolved.target),
    // 0 이나 음수는 갈 곳이 없다 — 없는 것으로 보고 파일 첫머리를 연다
    line: typeof line === 'number' && Number.isFinite(line) && line >= 1 ? line : undefined,
  }
}
