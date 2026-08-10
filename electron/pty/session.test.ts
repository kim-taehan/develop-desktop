import { describe, expect, it } from 'vitest'
import { ptyEnv } from './session'

describe('ptyEnv', () => {
  /**
   * 이것 때문에 함수로 뽑았다.
   *
   * Finder 로 띄운 앱에는 $LANG 이 없다. 그대로 두면 셸이 C 로케일로 돌아
   * 한글이 바이트 셋으로 흩어진다 — 치는 족족 `<0084>` 가 찍힌다.
   */
  it('$LANG 이 없으면 UTF-8 로케일을 넣는다', () => {
    expect(ptyEnv({}).LANG).toBe('en_US.UTF-8')
  })

  // 터미널에서 띄운 경우다. 사용자가 정한 로케일을 우리 것으로 덮으면
  // 그 사람 셸의 정렬·날짜·메시지가 앱 안에서만 달라진다.
  it('$LANG 이 있으면 그대로 둔다', () => {
    expect(ptyEnv({ LANG: 'ko_KR.UTF-8' }).LANG).toBe('ko_KR.UTF-8')
  })

  it('나머지 환경은 그대로 넘기고 TERM 만 우리 것으로 쓴다', () => {
    const env = ptyEnv({ PATH: '/usr/bin', TERM: 'dumb' })
    expect(env.PATH).toBe('/usr/bin')
    expect(env.TERM).toBe('xterm-256color')
  })
})
