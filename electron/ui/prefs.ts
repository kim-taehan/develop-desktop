import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { UiPrefs } from '../../shared/ipc/types'

// 화면 취향(테마·언어)을 ui.json 에 남긴다. window.json 과 같은 자리, 같은 방식이다.
//
// **왜 localStorage 가 아닌가:** 포장한 앱은 dist/index.html 을 loadFile 로 띄우므로
// 오리진이 `file://` 다. 크로미움은 file:// 오리진의 localStorage 를 디스크에 쓰지 않는다 —
// 정상 종료해도 leveldb 가 0바이트로 남는다. `npm run dev` 는 개발 서버(http://)라
// 저장이 되어서, 이 어긋남은 포장한 뒤에야 드러난다.
//
// **값을 여기서 검사하지 않는 이유:** 어떤 테마·언어가 있는지는 렌더러가 안다.
// 목록을 이쪽에 복사해 두면 테마를 하나 더할 때 고칠 자리가 둘이 된다. 여기는
// 문자열을 그대로 나르고, 아는 값인지는 읽는 쪽(useTheme·useLang)이 가린다.
//
// 읽기·쓰기 실패는 치명적이지 않다. 기본 테마·한국어로 뜨면 그만이다.

/** 아직 고른 적이 없으면 빈 문자열이다 — 렌더러가 기본값으로 받는다. */
export const EMPTY_UI_PREFS: UiPrefs = {
  theme: '',
  lang: '',
  sidebarWidth: '',
  sidebarCollapsed: '',
  shellDrawerOpen: '',
  shellDrawerHeight: '',
}

export function uiPrefsPath(userDataDir: string): string {
  return join(userDataDir, 'ui.json')
}

export async function loadUiPrefs(filePath: string): Promise<UiPrefs> {
  let raw: string
  try {
    raw = await readFile(filePath, 'utf8')
  } catch {
    return { ...EMPTY_UI_PREFS } // 파일이 없는 첫 실행. 오류가 아니다.
  }

  try {
    return normalize(JSON.parse(raw))
  } catch (error) {
    console.warn(`ui.json 을 읽지 못했습니다: ${describe(error)}`)
    return { ...EMPTY_UI_PREFS }
  }
}

export class UiPrefsStore {
  /** 저장은 한 줄로 세운다 — 두 쓰기가 겹치면 파일이 깨진다 (window/bounds.ts 와 같은 규칙). */
  #writing: Promise<void> = Promise.resolve()
  #prefs: UiPrefs

  constructor(
    private readonly filePath: string,
    initial: UiPrefs,
  ) {
    this.#prefs = { ...initial }
  }

  get prefs(): UiPrefs {
    return { ...this.#prefs }
  }

  /**
   * 한 칸만 바꾼다. 테마와 언어는 각자의 훅이 따로 부른다 — 통째로 받으면
   * 한쪽을 바꾸는 훅이 다른 쪽의 현재 값까지 알고 있어야 한다.
   *
   * 창 끌기와 달리 여기는 클릭 한 번에 한 번이라 묶어 둘 이유가 없다.
   */
  set(key: keyof UiPrefs, value: string): void {
    this.#prefs = { ...this.#prefs, [key]: value }
    const snapshot = this.#prefs
    this.#writing = this.#writing.then(() => writeUiPrefs(this.filePath, snapshot))
  }

  /** 기다리는 저장이 끝날 때까지 (종료 직전·시험에서) */
  flush(): Promise<void> {
    return this.#writing
  }
}

/** 임시 파일에 쓴 뒤 자리를 바꾼다 — 읽는 쪽이 반쯤 쓰인 파일을 보지 않게 (bounds.ts 와 같다). */
async function writeUiPrefs(filePath: string, prefs: UiPrefs): Promise<void> {
  const temporary = `${filePath}.tmp`
  try {
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(temporary, JSON.stringify(prefs, null, 2), 'utf8')
    await rename(temporary, filePath)
  } catch (error) {
    console.warn(`ui.json 을 쓰지 못했습니다: ${describe(error)}`)
  }
}

function normalize(parsed: unknown): UiPrefs {
  if (parsed === null || typeof parsed !== 'object') return { ...EMPTY_UI_PREFS }
  const source = parsed as Record<string, unknown>
  return {
    theme: toText(source['theme']),
    lang: toText(source['lang']),
    sidebarWidth: toText(source['sidebarWidth']),
    sidebarCollapsed: toText(source['sidebarCollapsed']),
    shellDrawerOpen: toText(source['shellDrawerOpen']),
    shellDrawerHeight: toText(source['shellDrawerHeight']),
  }
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
