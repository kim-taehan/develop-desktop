// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CodeEditor } from './CodeEditor'

// 스크롤은 화면 좌표라 jsdom 에서 확인할 수 없다. 대신 **어디로 가라고 했는지**를 본다 —
// scrollIntoView 에 넘긴 문서 위치가 그 줄의 시작이면 맞게 간 것이다.

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const noop = (): void => {}
/** 줄 시작 위치: 1→0, 2→2, 3→4, 4→6, 5→8 */
const DOC = '1\n2\n3\n4\n5'

/** 확장자를 모르는 이름을 쓴다 — 문법 모듈을 비동기로 실어 오지 않게 */
function view(value: string, revealLine?: number): React.ReactElement {
  return (
    <CodeEditor path="note.zzz" value={value} onChange={noop} onBlur={noop} revealLine={revealLine} />
  )
}

describe('CodeEditor revealLine', () => {
  it('내용이 나중에 도착해도 그 줄로 간다', () => {
    const scroll = vi.spyOn(EditorView, 'scrollIntoView')
    const { rerender } = render(view('', 3))

    // 탭만 선 상태 — 빈 문서에 대고 스크롤해봐야 갈 곳이 없다
    expect(scroll).not.toHaveBeenCalled()

    rerender(view(DOC, 3))
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.calls[0]?.[0]).toBe(4)
  })

  it('파일 끝을 넘는 줄은 끝 줄로 붙인다', () => {
    const scroll = vi.spyOn(EditorView, 'scrollIntoView')
    render(view(DOC, 99))

    expect(scroll.mock.calls[0]?.[0]).toBe(8)
  })

  it('갈 줄이 없으면 맨 위 그대로 둔다', () => {
    const scroll = vi.spyOn(EditorView, 'scrollIntoView')
    render(view(DOC))

    expect(scroll).not.toHaveBeenCalled()
  })

  it('같은 파일의 다음 검색 결과로 한 번 더 간다', () => {
    const scroll = vi.spyOn(EditorView, 'scrollIntoView')
    const { rerender } = render(view(DOC, 2))
    rerender(view(DOC, 5))

    expect(scroll.mock.calls.map((call) => call[0])).toEqual([2, 8])
  })
})
