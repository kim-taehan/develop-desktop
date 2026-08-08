import { describe, expect, it } from 'vitest'
import { parseUnifiedDiff } from './unifiedDiff'

describe('parseUnifiedDiff', () => {
  it('hunk 헤더의 줄 번호를 그대로 쓴다', () => {
    const rows = parseUnifiedDiff(
      ['diff --git a/x b/x', '--- a/x', '+++ b/x', '@@ -10,3 +20,3 @@', ' keep', '-old', '+new'].join(
        '\n',
      ),
    )

    expect(rows).toEqual([
      { kind: 'context', oldLine: 10, newLine: 20, text: 'keep' },
      { kind: 'del', oldLine: 11, text: 'old' },
      { kind: 'add', newLine: 21, text: 'new' },
    ])
  })

  it('hunk 앞의 헤더는 버린다 — +++ 를 추가된 줄로 세면 안 된다', () => {
    const rows = parseUnifiedDiff(['--- a/x', '+++ b/x', '@@ -1 +1 @@', '+one'].join('\n'))
    expect(rows).toEqual([{ kind: 'add', newLine: 1, text: 'one' }])
  })

  it('hunk 사이에 끊긴 자리를 넣는다', () => {
    const rows = parseUnifiedDiff(['@@ -1 +1 @@', ' a', '@@ -9 +9 @@', ' b'].join('\n'))
    expect(rows.map((row) => row.kind)).toEqual(['context', 'gap', 'context'])
  })

  it('"\\ No newline" 은 줄 번호를 올리지 않는다', () => {
    const rows = parseUnifiedDiff(
      ['@@ -1,2 +1,2 @@', '-a', '\\ No newline at end of file', '+b'].join('\n'),
    )
    expect(rows).toEqual([
      { kind: 'del', oldLine: 1, text: 'a' },
      { kind: 'add', newLine: 1, text: 'b' },
    ])
  })

  it('빈 문맥 줄(공백 한 글자)을 살린다', () => {
    const rows = parseUnifiedDiff(['@@ -1,2 +1,2 @@', ' ', '+x'].join('\n'))
    expect(rows[0]).toEqual({ kind: 'context', oldLine: 1, newLine: 1, text: '' })
  })

  it('내용이 없으면 빈 목록', () => {
    expect(parseUnifiedDiff('')).toEqual([])
  })
})
