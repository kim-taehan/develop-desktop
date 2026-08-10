import { spawn, type IPty } from 'node-pty'

export interface PtyHandlers {
  onData(chunk: string): void
  onExit(code: number): void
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
      env: { ...process.env, TERM: 'xterm-256color' } as Record<string, string>,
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
