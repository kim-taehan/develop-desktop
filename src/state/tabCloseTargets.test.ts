import { describe, expect, it } from 'vitest'
import { tabCloseTargets } from './tabCloseTargets'
import type { OpenFile } from './useOpenFiles'

const files = (...paths: string[]): OpenFile[] => paths.map((path) => ({ path, text: '' }))

describe('tabCloseTargets', () => {
  it('가운데 탭이면 왼쪽·오른쪽이 갈린다', () => {
    const targets = tabCloseTargets(files('a', 'b', 'c'), 'b')
    expect(targets.self).toEqual(['b'])
    expect(targets.left).toEqual(['a'])
    expect(targets.right).toEqual(['c'])
    expect(targets.others).toEqual(['a', 'c'])
  })

  it('맨 왼쪽 탭이면 왼쪽은 비어 있다', () => {
    const targets = tabCloseTargets(files('a', 'b'), 'a')
    expect(targets.left).toEqual([])
    expect(targets.right).toEqual(['b'])
  })

  // 메뉴가 열려 있는 사이에 그 탭이 닫혔을 수 있다.
  // 그때 "나머지 모두" 가 전부 닫기로 돌변하면 안 된다.
  it('없는 탭이면 전부 빈 목록이다', () => {
    const targets = tabCloseTargets(files('a', 'b'), 'z')
    expect(targets).toEqual({ self: [], others: [], left: [], right: [] })
  })
})
