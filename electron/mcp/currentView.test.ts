import { describe, expect, it } from 'vitest'
import { describeView } from './currentView'

const view = {
  activeTab: 'terminal',
  openFiles: ['src/a.ts', 'src/b.ts'],
  lastViewedFile: 'src/a.ts',
  unsaved: [],
}

describe('describeView', () => {
  it('아직 아무것도 못 받았으면 그렇다고 말한다', () => {
    expect(describeView({ view: undefined, focused: false })).toContain('받지 못했')
  })

  /**
   * 이 도구를 만든 이유다. 파일을 보는 동안 대화창이 가려지므로 사용자가 말을 거는
   * 순간의 활성 탭은 늘 terminal 이다 — 직전에 본 파일을 함께 주지 않으면
   * "이거" 를 풀 방법이 없다.
   */
  it('대화창을 보고 있으면 직전에 본 파일을 함께 알린다', () => {
    const text = describeView({ view, focused: true })
    expect(text).toContain('claude 대화창')
    expect(text).toContain('직전에 본 파일: src/a.ts')
    expect(text).toContain('"이거"')
  })

  it('파일을 보고 있으면 그 파일을 말한다', () => {
    const text = describeView({ view: { ...view, activeTab: 'src/b.ts' }, focused: true })
    expect(text).toContain('보고 있는 파일: src/b.ts')
  })

  it('앞에 나와 있지 않으면 그 사실을 먼저 알린다', () => {
    expect(describeView({ view, focused: false })).toContain('다른 프로젝트')
  })

  // 모르고 고치면 사용자가 치던 것이 사라진다
  it('저장 안 한 편집은 경고와 함께 알린다', () => {
    const text = describeView({ view: { ...view, unsaved: ['src/b.ts'] }, focused: true })
    expect(text).toContain('src/b.ts')
    expect(text).toContain('저장')
    expect(text).toContain('사라집니다')
  })

  it('저장 안 한 편집이 없으면 경고하지 않는다', () => {
    expect(describeView({ view, focused: true })).not.toContain('⚠')
  })

  it('열어 둔 파일이 없으면 없다고 말한다', () => {
    const empty = { ...view, openFiles: [], lastViewedFile: null }
    const text = describeView({ view: empty, focused: true })
    expect(text).toContain('열어 둔 파일 탭: 없음')
    expect(text).toContain('직전에 본 파일: 없음')
  })
})
