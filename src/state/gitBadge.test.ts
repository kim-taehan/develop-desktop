import { describe, expect, it } from 'vitest'
import { buildBadges, hasChangesUnder } from './gitBadge'
import { EMPTY_GIT_STATE, type GitFile, type GitState } from '../../shared/git/state'

const file = (path: string, status: GitFile['status']): GitFile => ({
  path,
  status,
  added: 0,
  removed: 0,
})

const state = (...files: GitFile[]): GitState => ({ ...EMPTY_GIT_STATE, isRepo: true, files })

describe('buildBadges', () => {
  it('경로로 상태를 찾을 수 있다', () => {
    const badges = buildBadges(state(file('src/a.ts', 'modified'), file('b.ts', 'untracked')))
    expect(badges.get('src/a.ts')).toBe('modified')
    expect(badges.get('b.ts')).toBe('untracked')
    expect(badges.get('없는.ts')).toBeUndefined()
  })

  it('변경이 없으면 빈 표다', () => {
    expect(buildBadges(EMPTY_GIT_STATE).size).toBe(0)
  })
})

describe('hasChangesUnder', () => {
  const badges = buildBadges(state(file('src/deep/a.ts', 'modified')))

  it('아래에 바뀐 파일이 있으면 참', () => {
    expect(hasChangesUnder(badges, 'src')).toBe(true)
    expect(hasChangesUnder(badges, 'src/deep')).toBe(true)
  })

  it('무관한 폴더는 거짓', () => {
    expect(hasChangesUnder(badges, 'docs')).toBe(false)
  })

  // `src` 가 바뀌었다고 `src2` 까지 켜지면 안 된다 — 경계는 슬래시다
  it('이름이 앞부분만 같은 폴더는 걸리지 않는다', () => {
    expect(hasChangesUnder(badges, 'sr')).toBe(false)
  })
})
