import { shell } from 'electron'
import { resolveInside } from './projectFs'

// 프로젝트 안의 파일을 **앱 바깥**에서 연다: OS 기본 앱 / 파일 관리자.
//
// 뷰어가 텍스트만 다루므로 PDF·이미지·압축 파일은 여기로 온다.
// trash.ts 와 같은 이유로 따로 둔다 — electron 의 shell 을 쓰기 때문이다.

/** OS 기본 앱으로 연다. 열지 못하면 false. */
export async function openExternal(root: string, relativePath: string): Promise<boolean> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return false

  // openPath 는 던지지 않고 **사유 문자열**을 돌려준다. 빈 문자열이 성공이다.
  const failure = await shell.openPath(resolved.target)
  return failure === ''
}

/** 파일 관리자에서 그 파일을 골라 보여준다 */
export async function revealEntry(root: string, relativePath: string): Promise<boolean> {
  const resolved = await resolveInside(root, relativePath)
  if (resolved === null) return false

  shell.showItemInFolder(resolved.target)
  return true
}
