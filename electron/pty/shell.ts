import { PtySession, type PtyHandlers } from './session'

// 로그를 지켜볼 셸. CLI 와 달리 **무엇을 띄울지 고를 것이 없다** — 이 컴퓨터의 셸 하나뿐이라
// locateCli 같은 탐색이 없고, 어디서 읽어 오느냐만 정하면 된다.

export interface ShellCommand {
  file: string
  args: string[]
}

/**
 * 이 컴퓨터의 셸과 그 인자.
 *
 * **로그인 셸로 띄운다(-l).** 아니면 사용자의 프로필이 안 읽혀 PATH 가 빈약해진다 —
 * 터미널에서는 되던 npm·node 가 이 칸에서만 "command not found" 로 나오는 모습이 된다.
 * (이 기능을 설계하는 도중 실제로 겪은 일이다.)
 *
 * env·platform 을 받는 이유는 테스트뿐이다 — 부르는 쪽은 process 의 것을 그대로 넘긴다.
 */
export function shellCommand(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): ShellCommand {
  // cmd.exe 에는 로그인 셸이라는 것이 없다
  if (platform === 'win32') return { file: env.COMSPEC ?? 'cmd.exe', args: [] }

  return { file: env.SHELL ?? '/bin/zsh', args: ['-l'] }
}

export class ShellTerminal extends PtySession {
  constructor(cwd: string, cols: number, rows: number, handlers: PtyHandlers) {
    const { file, args } = shellCommand(process.env, process.platform)
    super(file, args, cwd, cols, rows, handlers)
  }
}
