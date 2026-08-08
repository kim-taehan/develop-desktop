import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectWatcher } from './watcher'

// 실제 파일시스템 이벤트를 기다린다 — 감시가 도는지 확인하는 것이 목적이라
// 흉내로는 의미가 없다. (디바운스 300ms + 여유)
const settle = (ms = 700): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

describe('ProjectWatcher', () => {
  let root: string
  let watcher: ProjectWatcher | null = null

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'devdesk-watch-'))
    await mkdir(join(root, 'src'))
    await mkdir(join(root, 'node_modules'))
  })

  afterEach(async () => {
    watcher?.dispose()
    watcher = null
    await rm(root, { recursive: true, force: true })
  })

  it('파일이 생기면 알린다', async () => {
    const onChange = vi.fn()
    watcher = new ProjectWatcher(root, onChange)

    await writeFile(join(root, 'src', 'new.ts'), 'x')
    await settle()

    expect(onChange).toHaveBeenCalled()
  })

  it('여러 번 바뀌어도 한 번만 알린다 — 빌드 한 번에 이벤트가 수백 개 온다', async () => {
    const onChange = vi.fn()
    watcher = new ProjectWatcher(root, onChange)

    for (let index = 0; index < 20; index++) {
      await writeFile(join(root, 'src', `f${index}.ts`), 'x')
    }
    await settle()

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('감출 디렉터리의 변경은 깨우지 않는다', async () => {
    // 폴더를 만들자마자 감시를 걸면 macOS 가 그 직전 변경을 "루트 자신" 이벤트로
    // 한 번 흘려보낸다 — 앱에서는 프로젝트를 연 직후 한 번 더 읽는 정도라 두었다.
    // 여기서는 감출 디렉터리 필터만 보려는 것이므로 가라앉히고 시작한다.
    await settle(200)
    const onChange = vi.fn()
    watcher = new ProjectWatcher(root, onChange)

    await writeFile(join(root, 'node_modules', 'junk.js'), 'x')
    await settle()

    expect(onChange).not.toHaveBeenCalled()
  })

  it('닫은 뒤에는 알리지 않는다 — 기다리던 알림도 취소한다', async () => {
    const onChange = vi.fn()
    watcher = new ProjectWatcher(root, onChange)

    await writeFile(join(root, 'src', 'a.ts'), 'x')
    watcher.dispose() // 디바운스가 끝나기 전에 닫는다
    watcher = null
    await settle()

    expect(onChange).not.toHaveBeenCalled()
  })

  it('없는 폴더를 감시해도 앱이 죽지 않는다', () => {
    expect(() => new ProjectWatcher(join(root, 'gone'), vi.fn()).dispose()).not.toThrow()
  })
})
