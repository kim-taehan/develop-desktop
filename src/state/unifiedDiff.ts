// unified diff 텍스트 → 화면이 그릴 행들.
//
// hunk 헤더가 줄 번호의 유일한 근거다. 세어서 맞추려 하면 `\ No newline` 같은
// 메타 줄에서 어긋난다.

export type DiffRow =
  | { kind: 'context'; oldLine: number; newLine: number; text: string }
  | { kind: 'add'; newLine: number; text: string }
  | { kind: 'del'; oldLine: number; text: string }
  /** hunk 사이의 끊긴 자리 */
  | { kind: 'gap' }

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

export function parseUnifiedDiff(text: string): DiffRow[] {
  const rows: DiffRow[] = []
  let oldLine = 0
  let newLine = 0
  let inHunk = false

  for (const line of text.split('\n')) {
    const hunk = HUNK.exec(line)
    if (hunk) {
      // hunk 사이는 이어지지 않은 자리다. 첫 hunk 앞에는 두지 않는다.
      if (inHunk) rows.push({ kind: 'gap' })
      oldLine = Number(hunk[1])
      newLine = Number(hunk[3])
      inHunk = true
      continue
    }

    // 헤더(diff --git, ---, +++, index, new file mode …)는 hunk 전에 나온다
    if (!inHunk) continue

    // "\ No newline at end of file" — 내용이 아니라 메타다. 줄 번호를 올리면 안 된다.
    if (line.startsWith('\\')) continue

    const marker = line.charAt(0)
    const body = line.slice(1)

    if (marker === '+') {
      rows.push({ kind: 'add', newLine, text: body })
      newLine += 1
    } else if (marker === '-') {
      rows.push({ kind: 'del', oldLine, text: body })
      oldLine += 1
    } else if (marker === ' ') {
      rows.push({ kind: 'context', oldLine, newLine, text: body })
      oldLine += 1
      newLine += 1
    }
    // 그 밖(빈 문자열 = 마지막 조각)은 버린다. 진짜 빈 문맥 줄은 ' ' 한 글자로 온다.
  }

  return rows
}
