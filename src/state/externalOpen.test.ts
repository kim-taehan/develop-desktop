import { describe, expect, it } from 'vitest'
import { extensionOf, openTargetOf } from './externalOpen'

describe('extensionOf', () => {
  it('마지막 점 뒤를 소문자로 준다', () => {
    expect(extensionOf('a/b/사진.PNG')).toBe('png')
    expect(extensionOf('archive.tar.gz')).toBe('gz')
  })

  it('숨김 파일은 확장자가 아니다', () => {
    expect(extensionOf('.gitignore')).toBe('')
    expect(extensionOf('src/.env')).toBe('')
  })

  it('점이 없으면 빈 문자열', () => {
    expect(extensionOf('Makefile')).toBe('')
  })
})

describe('openTargetOf', () => {
  it('텍스트는 앱 뷰어에서 연다', () => {
    expect(openTargetOf('src/App.tsx')).toBe('viewer')
    expect(openTargetOf('README.md')).toBe('viewer')
    expect(openTargetOf('Makefile')).toBe('viewer')
  })

  it('뷰어가 못 읽는 것은 OS 기본 앱으로 넘긴다', () => {
    expect(openTargetOf('docs/설계.pdf')).toBe('external')
    expect(openTargetOf('shot.png')).toBe('external')
  })

  it('압축·설치 파일은 열지 않고 자리만 보여준다', () => {
    expect(openTargetOf('release/app.dmg')).toBe('reveal')
    expect(openTargetOf('bundle.zip')).toBe('reveal')
  })
})
