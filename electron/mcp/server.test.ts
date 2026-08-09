import { afterEach, describe, expect, it, vi } from 'vitest'
import { McpServer } from './server'

// 실제로 포트를 열어 확인한다 — 토큰·경로·프로젝트 신원은 전부 HTTP 층에 걸려 있어서
// 함수만 불러서는 지켜지는지 알 수 없다.

describe('McpServer', () => {
  let server: McpServer | null = null

  afterEach(async () => {
    await server?.stop()
    server = null
  })

  const start = async (
    run = vi.fn().mockResolvedValue('열었습니다'),
  ): Promise<{ url: (path: string) => string; token: string; run: typeof run }> => {
    server = new McpServer(run)
    await server.start()
    const address = server.address()
    if (address === null) throw new Error('서버가 뜨지 않았다')
    return {
      url: (path) => `http://127.0.0.1:${address.port}${path}`,
      token: address.token,
      run,
    }
  }

  const call = (name: string): string =>
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: { path: 'a.ts' } } })

  it('토큰이 없으면 401 이다', async () => {
    const { url } = await start()
    const response = await fetch(url('/mcp/proj-1'), { method: 'POST', body: call('open_file') })
    expect(response.status).toBe(401)
  })

  it('틀린 토큰도 401 이다', async () => {
    const { url } = await start()
    const response = await fetch(url('/mcp/proj-1'), {
      method: 'POST',
      headers: { Authorization: 'Bearer not-the-token' },
      body: call('open_file'),
    })
    expect(response.status).toBe(401)
  })

  // 프로젝트 신원이 주소에서 오지 않으면 A 탭의 CLI 가 B 탭을 열 수 있다
  it('URL 의 프로젝트 id 로 도구를 부른다', async () => {
    const { url, token, run } = await start()
    const response = await fetch(url('/mcp/proj-1'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: call('open_file'),
    })

    expect(response.status).toBe(200)
    expect(run).toHaveBeenCalledWith('proj-1', 'open_file', { path: 'a.ts' })
    const body = (await response.json()) as { result: { content: { text: string }[] } }
    expect(body.result.content[0]?.text).toBe('열었습니다')
  })

  it('프로젝트 없는 주소는 404 다', async () => {
    const { url, token } = await start()
    const response = await fetch(url('/mcp/'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: call('open_file'),
    })
    expect(response.status).toBe(404)
  })

  // 스트리밍(GET)·세션 종료(DELETE)는 쓰지 않는다
  it('POST 가 아니면 405 다', async () => {
    const { url, token } = await start()
    const response = await fetch(url('/mcp/proj-1'), {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(response.status).toBe(405)
  })

  it('알림에는 본문 없이 202 로 답한다', async () => {
    const { url, token } = await start()
    const response = await fetch(url('/mcp/proj-1'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    })
    expect(response.status).toBe(202)
  })

  it('끄면 그 포트로 더 닿지 않는다', async () => {
    const { url, token } = await start()
    await server?.stop()
    await expect(
      fetch(url('/mcp/proj-1'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: call('open_file'),
      }),
    ).rejects.toThrow()
  })

  it('두 번 켜도 주소는 하나다', async () => {
    await start()
    const first = server?.address()
    await server?.start()
    expect(server?.address()).toEqual(first)
  })
})
