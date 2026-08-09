import { describe, expect, it } from 'vitest'
import { launchArgs } from './args'

describe('launchArgs', () => {
  it('아무것도 안 고르면 인자가 없다', () => {
    expect(launchArgs('claude', { skipPermissions: false })).toEqual([])
  })

  it('이어서 열기는 --resume 으로 넘긴다', () => {
    expect(launchArgs('claude', { resumeId: 'abc', skipPermissions: false })).toEqual([
      '--resume',
      'abc',
    ])
  })

  it('퍼미션 건너뛰기를 켜면 플래그가 붙는다', () => {
    expect(launchArgs('claude', { skipPermissions: true })).toEqual([
      '--dangerously-skip-permissions',
    ])
  })

  it('둘 다 켜도 서로 밀어내지 않는다', () => {
    expect(launchArgs('claude', { resumeId: 'abc', skipPermissions: true })).toEqual([
      '--resume',
      'abc',
      '--dangerously-skip-permissions',
    ])
  })

  // 이것 때문에 함수로 뽑았다 — 모르는 인자를 받으면 그 CLI 는 아예 안 뜬다
  it('claude 가 아니면 무엇을 켜든 붙이지 않는다', () => {
    const mcp = { port: 1234, token: 't', projectId: 'p' }
    expect(launchArgs('opencode', { resumeId: 'abc', skipPermissions: true, mcp })).toEqual([])
    expect(launchArgs('codex', { resumeId: 'abc', skipPermissions: true, mcp })).toEqual([])
  })

  it('MCP 가 꺼져 있으면 --mcp-config 가 없다', () => {
    expect(launchArgs('claude', { skipPermissions: false })).toEqual([])
  })

  it('MCP 주소에 프로젝트와 토큰이 함께 실린다', () => {
    const args = launchArgs('claude', {
      skipPermissions: false,
      mcp: { port: 4321, token: 'secret', projectId: 'proj-1' },
    })

    expect(args[0]).toBe('--mcp-config')
    const config = JSON.parse(args[1] as string) as {
      mcpServers: { 'develop-desktop': { url: string; headers: Record<string, string> } }
    }
    const server = config.mcpServers['develop-desktop']
    // 프로젝트 id 가 주소에 없으면 서버가 어느 탭의 요청인지 알 수 없다
    expect(server.url).toBe('http://127.0.0.1:4321/mcp/proj-1')
    expect(server.headers['Authorization']).toBe('Bearer secret')
  })

  /**
   * --mcp-config 는 **가변인자**다. 뒤에 플래그가 아닌 값이 오면 그것까지 설정 파일
   * 이름으로 먹는다 (`claude --mcp-config <json> mcp list` 는 `mcp`·`list` 를 파일로 찾는다).
   * 그래서 늘 마지막이어야 한다.
   */
  it('--mcp-config 는 맨 뒤에 온다', () => {
    const args = launchArgs('claude', {
      resumeId: 'abc',
      skipPermissions: true,
      mcp: { port: 1, token: 't', projectId: 'p' },
    })
    expect(args.indexOf('--mcp-config')).toBe(args.length - 2)
  })

  // 남의 MCP 설정을 끄지 않는다
  it('--strict-mcp-config 는 붙이지 않는다', () => {
    const args = launchArgs('claude', {
      skipPermissions: false,
      mcp: { port: 1, token: 't', projectId: 'p' },
    })
    expect(args).not.toContain('--strict-mcp-config')
  })
})
