import { shell } from 'electron'
import type { CreateResult } from '../../shared/ipc/types'
import { resolveInside } from './projectFs'

// 휴지통으로 보낸다.
//
// **지우지 않는다.** 트리에서 잘못 누른 것을 되돌릴 방법이 있어야 한다.
//
// 이것만 따로 둔 이유는 electron 의 shell 을 쓰기 때문이다 — projectFs 에 두면
// 그 파일을 부르는 모든 테스트가 electron 을 필요로 하게 된다.

export async function trashEntry(root: string, relativePath: string): Promise<CreateResult> {
  // 루트 자체를 버리는 것은 막는다 — 프로젝트 폴더가 통째로 사라진다
  if (relativePath === '' || relativePath === '.') return { ok: false, reason: 'not_allowed' }

  const resolved = await resolveInside(root, relativePath)
  if (resolved === null || resolved.target === resolved.root) {
    return { ok: false, reason: 'not_allowed' }
  }

  try {
    await shell.trashItem(resolved.target)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
