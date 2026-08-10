import { spawn, type IPty } from 'node-pty'
import { CLI_LABEL, type CliKind } from '../../shared/cli'
import { locateCli } from '../agent/locateCli'
import { tf } from '../../shared/i18n/messages'

interface Handlers {
  onData(chunk: string): void
  onExit(code: number): void
}

/**
 * 고른 CLI 를 pty 로 띄운다.
 *
 * TUI(스트리밍·도구 승인·플랜 모드·슬래시 커맨드)는 CLI 가 직접 그리므로
 * 여기서는 바이트를 양방향으로 옮기는 일만 한다. 그래서 CLI 마다 다룰 것이 없다 —
 * 어느 것을 띄우느냐만 다르다.
 */
export class CliTerminal {
  readonly #pty: IPty

  constructor(
    kind: CliKind,
    cwd: string,
    cols: number,
    rows: number,
    /** CLI 에 그대로 넘길 인자 (예: claude 의 --resume) */
    args: string[],
    handlers: Handlers,
  ) {
    const launch = locateCli(kind)
    if (!launch) {
      throw new Error(
        tf('Could not find the {0} executable. Point DEVDESK_{1}_PATH at it.', CLI_LABEL[kind], kind.toUpperCase()),
      )
    }

    // prefix 는 윈도우에서 cmd.exe 를 앞에 세울 때만 붙는다 (locateCli 참고)
    this.#pty = spawn(launch.file, [...launch.prefix, ...args], {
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
