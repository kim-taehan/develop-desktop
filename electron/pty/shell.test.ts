import { describe, expect, it } from 'vitest'
import { shellCommand } from './shell'

describe('shellCommand', () => {
  it('$SHELL 을 그대로 쓴다', () => {
    expect(shellCommand({ SHELL: '/opt/homebrew/bin/fish' }, 'darwin')).toEqual({
      file: '/opt/homebrew/bin/fish',
      args: ['-l'],
    })
  })

  it('$SHELL 이 없으면 /bin/zsh 로 간다', () => {
    expect(shellCommand({}, 'darwin').file).toBe('/bin/zsh')
  })

  /**
   * 이것 때문에 함수로 뽑았다.
   *
   * 로그인 셸이 아니면 프로필이 안 읽혀 PATH 가 빈약해진다 — 터미널에서는 되던
   * npm·node 가 이 칸에서만 "command not found" 로 나온다. 로그를 보려고 만든
   * 칸에서 개발 서버를 못 띄우면 있으나 마나다.
   */
  it('macOS·Linux 는 로그인 셸로 띄운다', () => {
    expect(shellCommand({ SHELL: '/bin/zsh' }, 'darwin').args).toEqual(['-l'])
    expect(shellCommand({ SHELL: '/bin/bash' }, 'linux').args).toEqual(['-l'])
  })

  it('윈도우는 %COMSPEC% 을 쓰고 로그인 플래그가 없다', () => {
    expect(shellCommand({ COMSPEC: 'C:\\Windows\\System32\\cmd.exe' }, 'win32')).toEqual({
      file: 'C:\\Windows\\System32\\cmd.exe',
      args: [],
    })
  })

  it('윈도우에서 %COMSPEC% 이 없으면 cmd.exe 로 간다', () => {
    expect(shellCommand({}, 'win32')).toEqual({ file: 'cmd.exe', args: [] })
  })

  // 윈도우에 $SHELL 이 남아 있는 환경(git-bash 를 거친 셸 등)이 있다. 거기서 -l 을
  // 붙여 cmd.exe 를 부르면 뜨지 않는다 — 플랫폼이 먼저다.
  it('윈도우에서는 $SHELL 이 있어도 무시한다', () => {
    expect(shellCommand({ SHELL: '/bin/bash', COMSPEC: 'cmd.exe' }, 'win32')).toEqual({
      file: 'cmd.exe',
      args: [],
    })
  })
})
