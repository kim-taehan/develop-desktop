import type { CliKind } from '../../shared/cli'

// CLI 에 넘길 인자를 정하는 자리.
//
// **claude 말고는 아무것도 안 붙인다.** 모르는 인자를 받은 CLI 는 뜨지 않고 죽는데,
// 그러면 화면에는 빈 터미널만 남아 원인이 안 보인다. 무엇을 붙일지 아는 것은
// 여기뿐이라, 터미널을 띄우는 쪽은 이 결과를 그대로 넘기기만 하면 된다.

export interface LaunchOptions {
  /** 이어서 열 대화. 없으면 새로 시작한다. */
  resumeId?: string | undefined
  /** 도구 승인을 묻지 않고 모두 허용할지 */
  skipPermissions: boolean
  /** 이 앱을 조작할 MCP 서버. 꺼져 있으면 없다. */
  mcp?: McpTarget | undefined
}

export interface McpTarget {
  port: number
  token: string
  /** 어느 프로젝트의 CLI 인지. 주소에 실어야 서버가 요청의 주인을 안다. */
  projectId: string
}

export function launchArgs(kind: CliKind, options: LaunchOptions): string[] {
  if (kind !== 'claude') return []

  const args: string[] = []
  if (options.resumeId !== undefined) args.push('--resume', options.resumeId)
  if (options.skipPermissions) args.push('--dangerously-skip-permissions')
  // --strict-mcp-config 는 붙이지 않는다 — 붙이면 사용자가 따로 등록해 둔 MCP 서버가
  // 전부 무시된다. 우리 것을 더하려고 남의 설정을 끌 이유는 없다.
  if (options.mcp !== undefined) args.push('--mcp-config', mcpConfig(options.mcp))
  return args
}

/** claude 는 파일 경로뿐 아니라 JSON 문자열도 받는다 — 임시 파일을 만들 필요가 없다. */
function mcpConfig(mcp: McpTarget): string {
  return JSON.stringify({
    mcpServers: {
      'develop-desktop': {
        type: 'http',
        url: `http://127.0.0.1:${mcp.port}/mcp/${encodeURIComponent(mcp.projectId)}`,
        headers: { Authorization: `Bearer ${mcp.token}` },
      },
    },
  })
}
