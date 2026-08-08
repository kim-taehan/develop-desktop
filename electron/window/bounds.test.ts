import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_WINDOW_SIZE,
  isVisibleOn,
  loadWindowState,
  placementFor,
  WindowStateStore,
  type Rect,
} from './bounds'

/** 노트북 화면 하나. 위쪽 25px 은 메뉴 막대라 workArea 에서 빠져 있다. */
const LAPTOP: Rect = { x: 0, y: 25, width: 1440, height: 875 }
/** 그 왼쪽에 붙인 외장 모니터 — 좌표가 음수다 */
const LEFT_MONITOR: Rect = { x: -1920, y: 0, width: 1920, height: 1080 }

describe('isVisibleOn', () => {
  it('화면 안에 온전히 있으면 보인다', () => {
    expect(isVisibleOn({ x: 100, y: 100, width: 1200, height: 700 }, [LAPTOP])).toBe(true)
  })

  it('걸쳐 있어도 잡을 만큼 나와 있으면 보인다', () => {
    // 오른쪽으로 밀려 나가 400px 만 남았다 — 끌어올 수 있다
    expect(isVisibleOn({ x: 1040, y: 200, width: 1200, height: 700 }, [LAPTOP])).toBe(true)
  })

  it('한 픽셀만 걸친 창은 보이는 것으로 치지 않는다', () => {
    // 이걸 복원하면 사용자는 창을 찾지도 끌어오지도 못한다
    expect(isVisibleOn({ x: 1439, y: 200, width: 1200, height: 700 }, [LAPTOP])).toBe(false)
  })

  it('제목표시줄만 겨우 걸친 세로 방향도 걸러낸다', () => {
    // 아래로 밀려 20px 만 남았다 — 물 자리가 없다
    expect(isVisibleOn({ x: 100, y: 880, width: 1200, height: 700 }, [LAPTOP])).toBe(false)
  })

  it('모니터를 뽑으면 그 화면에 있던 창은 안 보인다', () => {
    const onLeftMonitor: Rect = { x: -1500, y: 100, width: 1200, height: 700 }
    expect(isVisibleOn(onLeftMonitor, [LEFT_MONITOR, LAPTOP])).toBe(true)
    expect(isVisibleOn(onLeftMonitor, [LAPTOP])).toBe(false) // 뽑은 뒤
  })

  it('해상도가 줄어 창이 통째로 밖으로 나가면 안 보인다', () => {
    const wasOn4k: Rect = { x: 2600, y: 1400, width: 1200, height: 700 }
    expect(isVisibleOn(wasOn4k, [LAPTOP])).toBe(false)
  })

  it('화면이 하나도 없으면 보이지 않는다', () => {
    expect(isVisibleOn({ x: 0, y: 25, width: 1200, height: 700 }, [])).toBe(false)
  })

  it('최소치보다 작게 줄여 둔 창도 온전히 보이면 보인다', () => {
    // 잣대를 그대로 들이대면 멀쩡한 창이 매번 기본값으로 되돌아간다
    expect(isVisibleOn({ x: 200, y: 200, width: 90, height: 30 }, [LAPTOP])).toBe(true)
  })
})

describe('placementFor', () => {
  it('기억한 자리가 없으면 기본 크기에 위치는 비운다', () => {
    expect(placementFor({ bounds: null, maximized: false }, [LAPTOP])).toEqual({
      ...DEFAULT_WINDOW_SIZE,
    })
  })

  it('쓸 만한 자리는 그대로 되살린다', () => {
    const bounds: Rect = { x: 120, y: 60, width: 1000, height: 620 }
    expect(placementFor({ bounds, maximized: false }, [LAPTOP])).toEqual(bounds)
  })

  it('화면 밖 자리는 버리고 가운데로 돌려보낸다', () => {
    const bounds: Rect = { x: -1500, y: 100, width: 1200, height: 700 }
    const placement = placementFor({ bounds, maximized: false }, [LAPTOP])
    expect(placement).toEqual({ ...DEFAULT_WINDOW_SIZE })
    expect(placement.x).toBeUndefined() // 위치를 안 주면 Electron 이 가운데에 놓는다
  })
})

describe('loadWindowState', () => {
  let dir: string
  let file: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'devdesk-window-'))
    file = join(dir, 'window.json')
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('파일이 없는 첫 실행은 기억이 없다', async () => {
    expect(await loadWindowState(file)).toEqual({ bounds: null, maximized: false })
  })

  it('손상된 파일은 기본값으로 넘긴다 — 던지면 창이 안 뜬다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await writeFile(file, '{ 창을 쓰다 만 ', 'utf8')
    expect(await loadWindowState(file)).toEqual({ bounds: null, maximized: false })
  })

  it('숫자가 아닌 좌표는 자리 없음으로 본다', async () => {
    await writeFile(file, JSON.stringify({ bounds: { x: '0', y: 0, width: 8, height: 8 } }), 'utf8')
    expect((await loadWindowState(file)).bounds).toBeNull()
  })

  it('크기가 0 이하면 자리 없음으로 본다', async () => {
    await writeFile(file, JSON.stringify({ bounds: { x: 0, y: 0, width: 0, height: 700 } }), 'utf8')
    expect((await loadWindowState(file)).bounds).toBeNull()
  })

  it('최대화 기록이 없으면 최대화가 아니다', async () => {
    await writeFile(file, JSON.stringify({ bounds: null }), 'utf8')
    expect((await loadWindowState(file)).maximized).toBe(false)
  })
})

describe('WindowStateStore', () => {
  let dir: string
  let file: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'devdesk-window-store-'))
    file = join(dir, 'window.json')
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('저장한 자리를 다음 실행에서 되살린다', async () => {
    const store = new WindowStateStore(file)
    const bounds: Rect = { x: 10, y: 20, width: 900, height: 600 }

    store.save({ bounds, maximized: true })
    await store.flush()

    expect(await loadWindowState(file)).toEqual({ bounds, maximized: true })
  })

  it('드래그 중의 수십 번은 마지막 한 번으로 묶인다', async () => {
    const store = new WindowStateStore(file)
    for (let x = 0; x < 30; x++) {
      store.save({ bounds: { x, y: 0, width: 900, height: 600 }, maximized: false })
    }
    await store.flush()

    expect((await loadWindowState(file)).bounds?.x).toBe(29)
  })

  it('저장할 것이 없으면 파일을 만들지 않는다', async () => {
    const store = new WindowStateStore(file)
    await store.flush()

    expect((await loadWindowState(file)).bounds).toBeNull()
  })
})
