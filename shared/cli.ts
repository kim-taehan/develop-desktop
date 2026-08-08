// 터미널에 띄울 CLI. 프로젝트마다 고를 수 있고, 안 고르면 기본값을 쓴다.

export const CLI_KINDS = ['claude', 'opencode', 'codex'] as const

export type CliKind = (typeof CLI_KINDS)[number]

export const CLI_LABEL: Record<CliKind, string> = {
  claude: 'Claude Code',
  opencode: 'opencode',
  codex: 'Codex',
}

/** 탭처럼 자리가 좁은 곳에서 쓴다 — 이름을 밀어내지 않을 만큼 짧게. */
export const CLI_SHORT: Record<CliKind, string> = {
  claude: 'Claude',
  opencode: 'Open',
  codex: 'Codex',
}

/** 기본값의 기본값. 사용자가 정하기 전까지 쓴다. */
export const DEFAULT_CLI: CliKind = 'claude'

/** 신뢰할 수 없는 값(저장 파일·IPC)을 CliKind 로 좁힌다. */
export function toCliKind(value: unknown): CliKind | null {
  return CLI_KINDS.includes(value as CliKind) ? (value as CliKind) : null
}
