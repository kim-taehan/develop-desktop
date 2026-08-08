import { mkdtempSync, mkdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// locateCli 는 process.platform·환경변수·홈 디렉터리를 본다. 셋 다 갈아 끼우고
// **실제 파일**을 만들어 검사한다 — fs 를 흉내 내면 실행 비트 판정이 빠진다.

let root: string

/** 실행 가능한 빈 파일 하나 */
function put(...parts: string[]): string {
  const path = join(root, ...parts)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, '')
  chmodSync(path, 0o755)
  return path
}

async function load(platform: string, env: Record<string, string> = {}) {
  vi.resetModules()
  vi.doMock('node:os', async () => ({
    ...(await vi.importActual<typeof import('node:os')>('node:os')),
    homedir: () => root,
  }))
  Object.defineProperty(process, 'platform', { value: platform, configurable: true })
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value)
  return import('./locateCli')
}

const realPlatform = process.platform

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'locate-cli-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
  Object.defineProperty(process, 'platform', { value: realPlatform, configurable: true })
  vi.unstubAllEnvs()
  vi.doUnmock('node:os')
})

describe('locateCli — posix', () => {
  it('홈 후보에서 찾으면 그대로 띄운다 (감싸지 않는다)', async () => {
    const path = put('.local', 'bin', 'claude')
    const { locateCli } = await load('darwin')
    expect(locateCli('claude')).toEqual({ file: path, prefix: [] })
  })

  it('없으면 undefined — 부르는 쪽이 사용자에게 알린다', async () => {
    const { locateCli } = await load('darwin')
    expect(locateCli('codex')).toBeUndefined()
  })

  it('환경변수 지정이 후보보다 앞선다', async () => {
    put('.local', 'bin', 'claude')
    const chosen = put('elsewhere', 'claude')
    const { locateCli } = await load('darwin', { DEVDESK_CLAUDE_PATH: chosen })
    expect(locateCli('claude')?.file).toBe(chosen)
  })

  // 지정한 것이 없으면 후보로 되돌아가지 않는다 — 지정은 "이걸 써라" 라는 뜻이고,
  // 조용히 다른 것을 띄우면 어느 것이 도는지 알 수 없게 된다.
  it('지정한 경로가 없으면 후보로 물러서지 않는다', async () => {
    put('.local', 'bin', 'claude')
    const { locateCli } = await load('darwin', {
      DEVDESK_CLAUDE_PATH: join(root, '없는파일'),
    })
    expect(locateCli('claude')).toBeUndefined()
  })
})

describe('locateCli — windows', () => {
  it('.exe 는 그대로 띄운다', async () => {
    const dir = join(root, 'bin')
    const path = put('bin', 'claude.exe')
    const { locateCli } = await load('win32', { PATH: dir, COMSPEC: 'C:\\cmd.exe' })
    expect(locateCli('claude')).toEqual({ file: path, prefix: [] })
  })

  // npm -g 로 깐 CLI 는 .cmd 심이다. CreateProcess 가 직접 못 띄우므로 cmd.exe 를 세운다.
  it('.cmd 는 cmd.exe 로 감싼다', async () => {
    const dir = join(root, 'npm')
    const path = put('npm', 'claude.cmd')
    const { locateCli } = await load('win32', { PATH: dir, COMSPEC: 'C:\\cmd.exe' })
    expect(locateCli('claude')).toEqual({
      file: 'C:\\cmd.exe',
      prefix: ['/d', '/s', '/c', path],
    })
  })

  it('같은 자리에 둘 다 있으면 .exe 를 고른다', async () => {
    const dir = join(root, 'bin')
    const exe = put('bin', 'claude.exe')
    put('bin', 'claude.cmd')
    const { locateCli } = await load('win32', { PATH: dir, COMSPEC: 'C:\\cmd.exe' })
    expect(locateCli('claude')?.file).toBe(exe)
  })

  it('PATH 가 %APPDATA%\\npm 보다 앞선다', async () => {
    const dir = join(root, 'bin')
    const first = put('bin', 'claude.exe')
    put('appdata', 'npm', 'claude.cmd')
    const { locateCli } = await load('win32', {
      PATH: dir,
      APPDATA: join(root, 'appdata'),
      COMSPEC: 'C:\\cmd.exe',
    })
    expect(locateCli('claude')?.file).toBe(first)
  })

  it('PATH 에 없어도 %APPDATA%\\npm 에서 찾는다', async () => {
    const path = put('appdata', 'npm', 'opencode.cmd')
    const { locateCli } = await load('win32', {
      PATH: '',
      APPDATA: join(root, 'appdata'),
      COMSPEC: 'C:\\cmd.exe',
    })
    expect(locateCli('opencode')?.prefix).toEqual(['/d', '/s', '/c', path])
  })

  // 확장자 없는 이름은 윈도우에서 실행 파일이 아니다 — posix 규칙이 새어 들어오면
  // 디렉터리나 셸 스크립트를 집게 된다.
  it('확장자 없는 파일은 집지 않는다', async () => {
    const dir = join(root, 'bin')
    put('bin', 'claude')
    const { locateCli } = await load('win32', { PATH: dir, COMSPEC: 'C:\\cmd.exe' })
    expect(locateCli('claude')).toBeUndefined()
  })
})
