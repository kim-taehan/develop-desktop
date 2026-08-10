import { spawn, type IPty } from 'node-pty'

export interface PtyHandlers {
  onData(chunk: string): void
  onExit(code: number): void
}

/**
 * pty 에 넘길 환경.
 *
 * **$LANG 이 비면 UTF-8 로케일을 넣어 준다.** Finder 로 띄운 앱에는 $LANG 이 아예
 * 없고, 그러면 셸은 C 로케일로 돈다 — 한글 한 글자가 세 바이트 각각으로 취급돼
 * `<0084>` 같은 것이 찍히고 지우기도 안 된다. 터미널에서 `npm start` 로 띄우면
 * $LANG 이 딸려 와서 멀쩡하니, **포장한 앱에서만 나는 증상**이다.
 *
 * 값이 en_US 인 것은 고쳐야 할 것이 언어가 아니라 뒤의 `.UTF-8` 뿐이고, 이것이
 * macOS 에 늘 있는 로케일이기 때문이다. 이미 $LANG 이 있으면 손대지 않는다.
 *
 * env 를 받는 이유는 테스트뿐이다 — 부르는 쪽은 process 의 것을 그대로 넘긴다.
 */
export function ptyEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  return {
    ...env,
    TERM: 'xterm-256color',
    LANG: env.LANG ?? 'en_US.UTF-8',
  } as Record<string, string>
}

/**
 * pty 하나. **바이트를 양방향으로 옮기는 일만 한다.**
 *
 * 무엇을 띄울지는 위에서 정한다 — 여기는 실행 파일과 인자를 받을 뿐이라
 * CLI 든 셸이든 다룰 것이 없다.
 */
export class PtySession {
  readonly #pty: IPty

  constructor(
    file: string,
    args: string[],
    cwd: string,
    cols: number,
    rows: number,
    handlers: PtyHandlers,
  ) {
    this.#pty = spawn(file, args, {
      cwd,
      cols,
      rows,
      name: 'xterm-256color',
      env: ptyEnv(process.env),
    })

    this.#pty.onData(handlers.onData)
    this.#pty.onExit(({ exitCode }) => handlers.onExit(exitCode))
  }

  write(data: string): void {
    this.#pty.write(data)
  }

  resize(cols: number, rows: number): void {
    if (cols > 0 && rows > 0) this.#pty.resize(cols, rows)
  }

  dispose(): void {
    this.#pty.kill()
  }
}
