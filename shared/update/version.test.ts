import { describe, expect, it } from 'vitest'
import { compareVersions, isNewer } from './version'

describe('compareVersions', () => {
  // 문자열 비교였다면 "0.10.0" < "0.9.0" 이 되어 새 버전을 놓친다
  it('자릿수가 아니라 숫자로 견준다', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBe(1)
    expect(compareVersions('1.0.0', '0.99.99')).toBe(1)
  })

  it('v 접두사를 무시한다 — 태그는 v0.1.0, package.json 은 0.1.0 이다', () => {
    expect(compareVersions('v1.2.3', '1.2.3')).toBe(0)
  })

  it('없는 자리는 0 이다', () => {
    expect(compareVersions('1.2', '1.2.0')).toBe(0)
    expect(compareVersions('1.2.1', '1.2')).toBe(1)
  })

  it('prerelease 는 정식판보다 낮다', () => {
    expect(compareVersions('1.0.0-beta', '1.0.0')).toBe(-1)
    expect(compareVersions('1.0.0', '1.0.0-beta')).toBe(1)
    expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.1')).toBe(1)
  })

  it('읽을 수 없는 값은 0.0.0 으로 본다 — 이상한 태그에 앱이 흔들리지 않는다', () => {
    expect(compareVersions('아무거나', '0.0.0')).toBe(0)
    expect(compareVersions('0.0.1', '아무거나')).toBe(1)
  })
})

describe('isNewer', () => {
  it('같은 버전은 새 것이 아니다 — 매번 알리면 배경 소음이 된다', () => {
    expect(isNewer('0.1.0', '0.1.0')).toBe(false)
  })

  it('올라간 것만 참', () => {
    expect(isNewer('0.2.0', '0.1.0')).toBe(true)
    expect(isNewer('0.1.0', '0.2.0')).toBe(false)
  })
})
