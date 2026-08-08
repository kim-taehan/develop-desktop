import { describe, expect, it, vi } from 'vitest'
import { cycleTab, tabNavigation } from './tabCycle'
import type { OpenFilesApi } from './useOpenFiles'

describe('cycleTab', () => {
  const files = ['a.ts', 'b.ts']

  it('claude 다음은 연 순서대로', () => {
    expect(cycleTab({ active: 'terminal', files, direction: 1 })).toBe('a.ts')
    expect(cycleTab({ active: 'a.ts', files, direction: 1 })).toBe('b.ts')
  })

  it('끝에서 돌아온다 (양방향 래핑)', () => {
    expect(cycleTab({ active: 'b.ts', files, direction: 1 })).toBe('terminal')
    expect(cycleTab({ active: 'terminal', files, direction: -1 })).toBe('b.ts')
  })

  it('파일이 없으면 제자리 — 순환할 곳이 claude 뿐이다', () => {
    expect(cycleTab({ active: 'terminal', files: [], direction: 1 })).toBe('terminal')
  })

  it('모르는 탭이면 claude 기준으로 센다 — 순환이 멈추는 것보다 낫다', () => {
    expect(cycleTab({ active: 'gone.ts', files, direction: 1 })).toBe('a.ts')
  })
})

describe('tabNavigation', () => {
  const api = (active: string, paths: string[]): OpenFilesApi => ({
    files: paths.map((path) => ({ path, text: '' })),
    active,
    open: vi.fn(),
    openDiff: vi.fn(),
    close: vi.fn(),
    select: vi.fn(),
    edit: vi.fn(),
    flush: vi.fn(),
    error: null,
  })

  it('ㄴ 은 보고 있는 파일 탭을 닫는다', () => {
    const files = api('a.ts', ['a.ts'])
    tabNavigation(files).closeActive()
    expect(files.close).toHaveBeenCalledWith('a.ts')
  })

  it('claude 탭에서 ㄴ 은 아무 것도 안 한다 — 창을 닫지 않는다', () => {
    const files = api('terminal', ['a.ts'])
    tabNavigation(files).closeActive()
    expect(files.close).not.toHaveBeenCalled()
  })

  it('←·→ 는 순환한 결과를 고른다', () => {
    const files = api('terminal', ['a.ts'])
    tabNavigation(files).next()
    expect(files.select).toHaveBeenCalledWith('a.ts')
  })
})
