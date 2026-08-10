import { CLI_LABEL, type CliKind } from '../../shared/cli'
import { locateCli } from '../agent/locateCli'
import { tf } from '../../shared/i18n/messages'
import { PtySession, type PtyHandlers } from './session'

/**
 * 고른 CLI 를 pty 로 띄운다.
 *
 * TUI(스트리밍·도구 승인·플랜 모드·슬래시 커맨드)는 CLI 가 직접 그리므로
 * 바이트를 옮기는 일은 PtySession 에 맡긴다. 그래서 CLI 마다 다룰 것이 없다 —
 * 어느 것을 띄우느냐만 다르다.
 */
export class CliTerminal extends PtySession {
  constructor(
    kind: CliKind,
    cwd: string,
    cols: number,
    rows: number,
    /** CLI 에 그대로 넘길 인자 (예: claude 의 --resume) */
    args: string[],
    handlers: PtyHandlers,
  ) {
    const launch = locateCli(kind)
    if (!launch) {
      throw new Error(
        tf('Could not find the {0} executable. Point DEVDESK_{1}_PATH at it.', CLI_LABEL[kind], kind.toUpperCase()),
      )
    }

    // prefix 는 윈도우에서 cmd.exe 를 앞에 세울 때만 붙는다 (locateCli 참고)
    super(launch.file, [...launch.prefix, ...args], cwd, cols, rows, handlers)
  }
}
