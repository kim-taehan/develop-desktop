import { describe, expect, it } from 'vitest'
import { imageExtOf, promptTextOf, quotePath } from './dropText'

describe('quotePath', () => {
  it('공백이 없으면 그대로 둔다', () => {
    expect(quotePath('/Users/me/shot.png')).toBe('/Users/me/shot.png')
  })

  it('공백이 있으면 감싼다', () => {
    expect(quotePath('/Users/me/My Files/shot.png')).toBe('"/Users/me/My Files/shot.png"')
  })
})

describe('promptTextOf', () => {
  it('경로 뒤에 이어 쓸 빈 칸을 남긴다', () => {
    expect(promptTextOf(['/a.png'])).toBe('/a.png ')
  })

  it('여러 개는 빈 칸으로 잇는다', () => {
    expect(promptTextOf(['/a.png', '/b c.png'])).toBe('/a.png "/b c.png" ')
  })

  it('없으면 아무 것도 보내지 않는다 — 빈 칸도 프롬프트를 건드린다', () => {
    expect(promptTextOf([])).toBe('')
  })
})

describe('imageExtOf', () => {
  it('MIME 뒤쪽을 쓴다', () => {
    expect(imageExtOf('image/png')).toBe('png')
    expect(imageExtOf('image/jpeg')).toBe('jpeg')
  })

  it('모르는 형식은 png 로 둔다', () => {
    expect(imageExtOf('image/svg+xml')).toBe('png')
    expect(imageExtOf('')).toBe('png')
  })
})
