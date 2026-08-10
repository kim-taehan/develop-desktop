import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CLI } from '../../shared/cli'
import { MAX_OPEN_PROJECTS, pruneToRecentCap } from '../../shared/projects/record'
import { ProjectRegistry } from './registry'

describe('ProjectRegistry', () => {
  let dir: string
  let file: string
  let opened: ProjectRegistry[]

  // 만든 레지스트리는 모아 둔다 — 기다리는 저장이 남은 채 임시 폴더를 지우면
  // 테스트가 앱 문제와 무관하게 깨진다
  const load = async (path: string): Promise<ProjectRegistry> => {
    const registry = await ProjectRegistry.load(path)
    opened.push(registry)
    return registry
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'devdesk-registry-'))
    file = join(dir, 'projects.json')
    opened = []
  })

  afterEach(async () => {
    await Promise.all(opened.map((registry) => registry.flush()))
    await rm(dir, { recursive: true, force: true })
  })

  it('파일이 없는 첫 실행은 빈 상태다', async () => {
    const registry = await load(file)
    expect(registry.state()).toEqual({
      projects: [],
      openIds: [],
      activeId: null,
      defaultCli: DEFAULT_CLI,
      notifyEnabled: true,
      updateCheckEnabled: true,
      // 승인을 건너뛰는 쪽과 포트를 여는 쪽은 켠 기록이 있을 때만 켠다
      skipPermissions: false,
      mcpEnabled: false,
    })
  })

  it('열린 탭을 다음 실행에서 복원한다', async () => {
    const first = await load(file)
    first.open(dir, 1000, DEFAULT_CLI)
    await first.flush()

    const second = await load(file)
    const state = second.state()
    expect(state.openIds).toHaveLength(1)
    expect(state.activeId).toBe(state.openIds[0])
    expect(second.pathOf(state.openIds[0] as string)).toBe(dir)
  })

  it('같은 폴더를 다시 열면 탭이 늘지 않는다', async () => {
    const registry = await load(file)
    registry.open(dir, 1000, DEFAULT_CLI)
    const firstId = registry.state().openIds[0]
    registry.open(dir, 2000, DEFAULT_CLI)

    expect(registry.state().openIds).toEqual([firstId])
    expect(registry.state().projects).toHaveLength(1)
  })

  it('사라진 폴더는 복원하지 않되 기록은 남긴다', async () => {
    const gone = join(dir, 'gone')
    await writeFile(
      file,
      JSON.stringify({
        projects: [
          { id: 'x', path: gone, name: 'gone', favorite: true, cli: DEFAULT_CLI, lastOpenedAt: 1 },
        ],
        openIds: ['x'],
        activeId: 'x',
      }),
    )

    const registry = await load(file)
    expect(registry.state().openIds).toEqual([])
    expect(registry.state().activeId).toBeNull()
    expect(registry.state().projects).toHaveLength(1)
  })

  it('보고 있던 탭을 닫으면 옆 탭이 활성이 된다', async () => {
    const other = await mkdtemp(join(tmpdir(), 'devdesk-other-'))
    const registry = await load(file)
    registry.open(dir, 1000, DEFAULT_CLI)
    const firstId = registry.state().openIds[0] as string
    registry.open(other, 2000, DEFAULT_CLI)
    const secondId = registry.state().activeId

    registry.close(secondId as string)
    expect(registry.state().activeId).toBe(firstId)

    registry.close(firstId)
    expect(registry.state().activeId).toBeNull()
    // 기다리는 저장이 남아 있으면 임시 폴더를 지우는 것과 겹친다
    await registry.flush()
    await rm(other, { recursive: true, force: true })
  })

  it('즐겨찾기는 저장된다', async () => {
    const first = await load(file)
    first.open(dir, 1000, DEFAULT_CLI)
    const id = first.state().activeId as string
    first.toggleFavorite(id)
    await first.flush()

    const second = await load(file)
    expect(second.state().projects[0]?.favorite).toBe(true)
  })

  it('망가진 파일로도 앱이 뜬다', async () => {
    await writeFile(file, '{ 이건 JSON 이 아니다')
    const registry = await load(file)
    expect(registry.state().projects).toEqual([])
  })
})

describe('ProjectRegistry — 이름·CLI', () => {
  let dir: string
  let file: string
  let opened: ProjectRegistry[]

  const load = async (path: string): Promise<ProjectRegistry> => {
    const registry = await ProjectRegistry.load(path)
    opened.push(registry)
    return registry
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'devdesk-cli-'))
    file = join(dir, 'projects.json')
    opened = []
  })

  afterEach(async () => {
    await Promise.all(opened.map((registry) => registry.flush()))
    await rm(dir, { recursive: true, force: true })
  })

  it('이름을 바꾸고 저장한다', async () => {
    const first = await load(file)
    first.open(dir, 1000, DEFAULT_CLI)
    const id = first.state().activeId as string
    first.rename(id, '  내 프로젝트  ')
    await first.flush()

    const second = await load(file)
    // 앞뒤 공백은 떼고 저장한다
    expect(second.state().projects[0]?.name).toBe('내 프로젝트')
  })

  it('빈 이름은 무시한다 — 이름 없는 탭은 무엇인지 알 수 없다', async () => {
    const registry = await load(file)
    registry.open(dir, 1000, DEFAULT_CLI)
    const id = registry.state().activeId as string
    const before = registry.state().projects[0]?.name

    registry.rename(id, '   ')
    expect(registry.state().projects[0]?.name).toBe(before)
  })

  it('고른 CLI 로 열고, 다시 열 때 고른 것이 이긴다', async () => {
    const registry = await load(file)
    registry.open(dir, 1000, 'opencode')
    expect(registry.state().projects[0]?.cli).toBe('opencode')

    registry.open(dir, 2000, 'codex')
    expect(registry.state().projects[0]?.cli).toBe('codex')
  })

  it('알림 스위치는 저장된다', async () => {
    const first = await load(file)
    first.setNotifyEnabled(false)
    await first.flush()

    const second = await load(file)
    expect(second.state().notifyEnabled).toBe(false)
  })

  it('퍼미션 건너뛰기 스위치는 저장된다', async () => {
    const first = await load(file)
    first.setSkipPermissions(true)
    await first.flush()

    const second = await load(file)
    expect(second.state().skipPermissions).toBe(true)
  })

  it('프로젝트 CLI 와 기본값은 따로 산다', async () => {
    const first = await load(file)
    first.open(dir, 1000, 'codex')
    first.setDefaultCli('opencode')
    await first.flush()

    const second = await load(file)
    expect(second.state().defaultCli).toBe('opencode')
    // 기본값을 바꿔도 이미 연 프로젝트는 그대로다
    expect(second.state().projects[0]?.cli).toBe('codex')
  })
})

describe('pruneToRecentCap', () => {
  const record = (id: string, favorite: boolean, at: number) => ({
    id,
    path: `/tmp/${id}`,
    name: id,
    favorite,
    cli: DEFAULT_CLI,
    lastOpenedAt: at,
  })

  it('즐겨찾기는 상한에 세지도, 밀려나지도 않는다', () => {
    const projects = [
      record('old-favorite', true, 0),
      ...Array.from({ length: 5 }, (_, index) => record(`recent-${index}`, false, index + 1)),
    ]

    const kept = pruneToRecentCap(projects, 2)
    expect(kept.map((project) => project.id)).toEqual(['old-favorite', 'recent-4', 'recent-3'])
  })
})

describe('ProjectRegistry 상한', () => {
  it('MAX_OPEN_PROJECTS 를 넘겨 열면 거부하고 사유를 준다', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'devdesk-cap-'))
    const file = join(dir, 'projects.json')
    const roots = await Promise.all(
      Array.from({ length: MAX_OPEN_PROJECTS + 1 }, () =>
        mkdtemp(join(tmpdir(), 'devdesk-cap-root-')),
      ),
    )

    const registry = await ProjectRegistry.load(file)
    for (const root of roots.slice(0, MAX_OPEN_PROJECTS)) {
      expect(registry.open(root, 1000, DEFAULT_CLI)).toBeNull()
    }
    expect(registry.state().openIds).toHaveLength(MAX_OPEN_PROJECTS)

    const overflow = roots[MAX_OPEN_PROJECTS] as string
    expect(registry.open(overflow, 2000, DEFAULT_CLI)).toContain(`at most ${MAX_OPEN_PROJECTS}`)
    expect(registry.state().openIds).toHaveLength(MAX_OPEN_PROJECTS)

    // 이미 열린 것을 다시 열면 상한과 무관하게 전환된다
    const first = roots[0] as string
    expect(registry.open(first, 3000, DEFAULT_CLI)).toBeNull()

    await registry.flush()
    await rm(dir, { recursive: true, force: true })
    await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
  })
})
