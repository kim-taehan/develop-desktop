import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

// 창의 크기·위치·최대화를 기억한다. projects.json 이 아니라 window.json 이다.
//
// **DesktopState 에 얹지 않은 이유:** 그 상태는 stateEvent 로 렌더러에 통째로 나간다 —
// 화면이 그릴 일 없는 창 좌표가 창을 밀 때마다 렌더러까지 흘러가고, 탭 하나 여는 것과
// 창을 끄는 것이 같은 쓰기를 공유하게 된다. ProjectRegistry 는 프로젝트의 주인이고,
// 창 기하는 프로젝트가 아니다.
//
// **꺼진 화면의 함정:** 저장된 자리는 다음 실행에서 통째로 화면 밖일 수 있다 —
// 모니터를 뽑았거나, 해상도가 바뀌었거나, 화면 배치가 달라졌다. 그대로 복원하면
// 사용자가 찾지도 끌어오지도 못하는 보이지 않는 창이 뜬다. 그래서 지금 붙어 있는
// 디스플레이의 workArea 와 **잡을 수 있을 만큼** 겹치는지 확인하고, 아니면 기본값으로
// 되돌린다. 판정은 여기서 순수 함수로 한다 — electron 의 screen 없이 시험하려고.
//
// 읽기·쓰기 실패는 치명적이지 않다. 기본 크기로 뜨면 그만이다.

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** 다음 실행에 되살릴 창 상태. bounds 가 null 이면 기억한 자리가 아직 없다. */
export interface WindowState {
  bounds: Rect | null
  maximized: boolean
}

/** 기억한 자리를 못 믿을 때의 크기. 위치는 비운다 — Electron 이 기본 화면 가운데에 놓는다. */
export const DEFAULT_WINDOW_SIZE = { width: 1200, height: 800 } as const

/** BrowserWindow 생성자에 그대로 펼쳐 넣는 모양. x·y 가 없으면 가운데다. */
export interface WindowPlacement {
  width: number
  height: number
  x?: number
  y?: number
}

const EMPTY: WindowState = { bounds: null, maximized: false }

/**
 * 이만큼은 보여야 "잡을 수 있다" 로 친다.
 *
 * 한 픽셀만 걸쳐도 보인다고 하면, 화면 끝에 1px 남은 창을 복원해 놓고 사용자는 그것을
 * 찾지도 끌어오지도 못한다. 마우스로 제목표시줄을 물 수 있는 만큼을 요구한다.
 */
const MIN_VISIBLE_WIDTH = 120
const MIN_VISIBLE_HEIGHT = 40

/**
 * 지금 붙어 있는 화면들 위에서 이 창을 잡을 수 있는가.
 *
 * workAreas 는 데이터로 받는다 — electron 의 screen 을 여기서 부르면 이 판정을
 * 시험할 수 없다. 부르는 쪽이 `screen.getAllDisplays().map((d) => d.workArea)` 를 넘긴다.
 */
export function isVisibleOn(rect: Rect, workAreas: readonly Rect[]): boolean {
  // 창이 최소치보다 작으면 그 창의 전부가 보이는 것으로 충분하다 — 안 그러면
  // 사용자가 아주 작게 줄여 둔 멀쩡한 창이 매번 기본값으로 되돌아간다
  const needWidth = Math.min(MIN_VISIBLE_WIDTH, rect.width)
  const needHeight = Math.min(MIN_VISIBLE_HEIGHT, rect.height)

  return workAreas.some((area) => {
    const width = Math.min(rect.x + rect.width, area.x + area.width) - Math.max(rect.x, area.x)
    const height = Math.min(rect.y + rect.height, area.y + area.height) - Math.max(rect.y, area.y)
    return width >= needWidth && height >= needHeight
  })
}

/** 저장된 상태를 창에 줄 수 있는 자리로 바꾼다. 못 믿을 자리는 기본값이 된다. */
export function placementFor(state: WindowState, workAreas: readonly Rect[]): WindowPlacement {
  const bounds = state.bounds
  if (bounds === null || !isVisibleOn(bounds, workAreas)) return { ...DEFAULT_WINDOW_SIZE }
  return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
}

export function windowStatePath(userDataDir: string): string {
  return join(userDataDir, 'window.json')
}

export async function loadWindowState(filePath: string): Promise<WindowState> {
  let raw: string
  try {
    raw = await readFile(filePath, 'utf8')
  } catch {
    return { ...EMPTY } // 파일이 없는 첫 실행. 오류가 아니다.
  }

  try {
    return normalize(JSON.parse(raw))
  } catch (error) {
    // 손상된 파일 때문에 창이 안 뜨는 일은 없어야 한다
    console.warn(`window.json 을 읽지 못했습니다: ${describe(error)}`)
    return { ...EMPTY }
  }
}

/**
 * 드래그 한 번에 resize·move 가 수십 번 온다 — 이만큼 조용해진 뒤에 쓴다.
 * 매 이벤트마다 쓰면 디스크를 두들기고 쓰기끼리 겹친다.
 */
const QUIET_MS = 200

export class WindowStateStore {
  #timer: ReturnType<typeof setTimeout> | null = null
  #pending: WindowState | null = null
  /** 저장은 한 줄로 세운다 — 두 쓰기가 겹치면 파일이 깨진다 (projects/store.ts 와 같은 규칙). */
  #writing: Promise<void> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  save(state: WindowState): void {
    this.#pending = state
    if (this.#timer !== null) clearTimeout(this.#timer)
    this.#timer = setTimeout(() => this.#enqueue(), QUIET_MS)
  }

  /** 기다리는 저장을 지금 밀어 넣고 끝날 때까지 (종료 직전·시험에서) */
  async flush(): Promise<void> {
    this.#enqueue()
    await this.#writing
  }

  #enqueue(): void {
    if (this.#timer !== null) {
      clearTimeout(this.#timer)
      this.#timer = null
    }
    const state = this.#pending
    if (state === null) return
    this.#pending = null
    this.#writing = this.#writing.then(() => writeWindowState(this.filePath, state))
  }
}

/** 임시 파일에 쓴 뒤 자리를 바꾼다 — 읽는 쪽이 반쯤 쓰인 파일을 보지 않게 (store.ts 와 같다). */
async function writeWindowState(filePath: string, state: WindowState): Promise<void> {
  const temporary = `${filePath}.tmp`
  try {
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(temporary, JSON.stringify(state, null, 2), 'utf8')
    await rename(temporary, filePath)
  } catch (error) {
    console.warn(`window.json 을 쓰지 못했습니다: ${describe(error)}`)
  }
}

function normalize(parsed: unknown): WindowState {
  if (parsed === null || typeof parsed !== 'object') return { ...EMPTY }
  const source = parsed as Record<string, unknown>
  return { bounds: toRect(source['bounds']), maximized: source['maximized'] === true }
}

function toRect(value: unknown): Rect | null {
  if (value === null || typeof value !== 'object') return null
  const source = value as Record<string, unknown>

  const x = toFinite(source['x'])
  const y = toFinite(source['y'])
  const width = toFinite(source['width'])
  const height = toFinite(source['height'])
  if (x === null || y === null || width === null || height === null) return null
  // 크기가 0 이하면 복원할 창이 아니다 — 그대로 주면 보이지 않는 창이 뜬다
  if (width <= 0 || height <= 0) return null

  return { x, y, width, height }
}

function toFinite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
