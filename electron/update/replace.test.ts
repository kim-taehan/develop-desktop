import { describe, expect, it } from 'vitest'
import { bundleRootOf, percentOf, replaceScript } from './replace'

describe('bundleRootOf', () => {
  it('실행 파일 경로에서 번들 루트를 얻는다', () => {
    expect(bundleRootOf('/Applications/Develop Desktop.app/Contents/MacOS/Develop Desktop')).toBe(
      '/Applications/Develop Desktop.app',
    )
  })

  it('설치 자리를 가리지 않는다 — install.sh 가 물러선 개인 폴더도 그대로', () => {
    expect(
      bundleRootOf('/Users/me/Applications/Develop Desktop.app/Contents/MacOS/Develop Desktop'),
    ).toBe('/Users/me/Applications/Develop Desktop.app')
  })

  it('포장하지 않은 앱은 null 이다 — 갈아 끼울 대상이 없다', () => {
    expect(bundleRootOf('/Users/me/project/node_modules/electron/dist/Electron')).toBeNull()
  })
})

describe('percentOf', () => {
  it('길이를 알면 퍼센트다', () => {
    expect(percentOf(50, 200)).toBe(25)
  })

  it('길이를 모르면 -1 이다 — 0 이면 멈춘 것처럼 보인다', () => {
    expect(percentOf(1024, 0)).toBe(-1)
  })

  it('100 을 넘지 않는다 — 서버가 알려준 길이가 틀릴 수 있다', () => {
    expect(percentOf(300, 200)).toBe(100)
  })
})

describe('replaceScript', () => {
  const plan = {
    pid: 4242,
    staged: '/Users/me/Library/Application Support/Develop Desktop/update/0.4.0/unpacked/App.app',
    target: '/Applications/Develop Desktop.app',
    stage: '/Users/me/Library/Application Support/Develop Desktop/update/0.4.0',
    relaunch: false,
  }

  it('기다릴 프로세스를 적는다', () => {
    expect(replaceScript(plan)).toContain('kill -0 4242')
  })

  it('공백이 있는 경로를 감싼다', () => {
    expect(replaceScript(plan)).toContain(`'/Applications/Develop Desktop.app'`)
  })

  it('작은따옴표가 있는 경로도 감싼다 — 새어 나가면 셸이 그 자리에서 다른 명령을 읽는다', () => {
    const script = replaceScript({ ...plan, target: "/Apps/It's Here.app" })
    expect(script).toContain(`'/Apps/It'\\''s Here.app'`)
    expect(script).not.toContain(`'/Apps/It's Here.app'`)
  })

  it('지우기 전에 옮겨 둔다 — mv 가 실패해도 앱이 사라지지 않게', () => {
    const script = replaceScript(plan)
    const backup = script.indexOf(`mv '/Applications/Develop Desktop.app' '/Applications/Develop Desktop.app.old'`)
    expect(backup).toBeGreaterThan(-1)
    // 되돌리는 길이 있어야 한다
    expect(script).toContain(`mv '/Applications/Develop Desktop.app.old' '/Applications/Develop Desktop.app'`)
  })

  it('「나중에」로 미룬 교체는 앱을 띄우지 않는다', () => {
    expect(replaceScript(plan)).not.toContain('open ')
  })

  it('「지금 재시작」은 갈아 끼운 자리를 띄운다', () => {
    expect(replaceScript({ ...plan, relaunch: true })).toContain(
      `open '/Applications/Develop Desktop.app'`,
    )
  })
})
