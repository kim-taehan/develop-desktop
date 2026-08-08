// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useOpenFiles } from './useOpenFiles'

// 검색 결과로 연 탭이 **어느 줄로 갈지**를 지킨다.
// 내용은 탭이 선 뒤에 비동기로 들어오므로, 그때 갈 줄을 잃지 않는지가 핵심이다.

afterEach(cleanup)

const TEXT = '한\n두\n세\n'

/** 이 테스트가 부르는 창구는 readFile 하나뿐이다 */
function stubReadFile(): void {
  window.dev = {
    readFile: () => Promise.resolve({ ok: true, text: TEXT, mtimeMs: 1 }),
  } as unknown as Window['dev']
}

describe('useOpenFiles.open', () => {
  it('검색 결과로 열면 갈 줄이 탭에 실린다', () => {
    stubReadFile()
    const { result } = renderHook(() => useOpenFiles('p1'))

    act(() => result.current.open('src/a.ts', 42))
    expect(result.current.files[0]?.revealLine).toBe(42)
  })

  it('내용이 늦게 도착해도 갈 줄은 살아남는다', async () => {
    stubReadFile()
    const { result } = renderHook(() => useOpenFiles('p1'))

    act(() => result.current.open('src/a.ts', 42))
    await waitFor(() => expect(result.current.files[0]?.text).toBe(TEXT))
    expect(result.current.files[0]?.revealLine).toBe(42)
  })

  it('이미 열린 파일을 다른 줄로 다시 열면 갈 줄이 바뀐다', async () => {
    stubReadFile()
    const { result } = renderHook(() => useOpenFiles('p1'))

    act(() => result.current.open('src/a.ts', 42))
    await waitFor(() => expect(result.current.files[0]?.text).toBe(TEXT))

    act(() => result.current.open('src/a.ts', 100))
    expect(result.current.files).toHaveLength(1)
    expect(result.current.files[0]?.revealLine).toBe(100)
  })

  it('줄 없이 열면 갈 곳도 없다 — 트리에서 누른 것은 맨 위다', async () => {
    stubReadFile()
    const { result } = renderHook(() => useOpenFiles('p1'))

    act(() => result.current.open('src/a.ts', 42))
    await waitFor(() => expect(result.current.files[0]?.text).toBe(TEXT))

    act(() => result.current.open('src/a.ts'))
    expect(result.current.files[0]?.revealLine).toBeUndefined()
  })
})
