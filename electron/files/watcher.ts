import { watch, type FSWatcher } from 'node:fs'
import { sep } from 'node:path'

// 프로젝트 폴더가 바뀌면 알린다 — claude 가 파일을 만들고 지우는데 트리가 그대로면
// 화면이 거짓말을 한다.
//
// **무엇이 바뀌었는지는 말하지 않는다.** 재귀 감시가 주는 경로는 플랫폼마다 다르고
// (이름 변경은 두 이벤트로 오거나 하나로 온다) 놓치는 경우도 있어, 그걸 믿고 트리의
// 한 조각만 고치면 화면과 디스크가 조용히 어긋난다. "뭔가 바뀌었다" 만 말하고
// 다시 읽는 것은 화면이 정한다.

/** 감시에서 걸러 낼 디렉터리. 트리에 안 보이는 것이 바뀌었다고 깨울 이유가 없다. */
const SKIP = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-electron',
  'build',
  '.next',
  '.venv',
  '__pycache__',
])

/**
 * 이만큼 조용해야 알린다.
 *
 * 빌드 한 번에 이벤트가 수백 개씩 온다 — 그때마다 알리면 트리를 그 횟수만큼 다시 읽는다.
 */
const QUIET_MS = 300

export class ProjectWatcher {
  readonly #watcher: FSWatcher | null
  #timer: ReturnType<typeof setTimeout> | null = null

  constructor(root: string, onChange: () => void) {
    try {
      // recursive 는 macOS·Windows 만 지원한다. 안 되는 곳에서는 감시를 포기하고
      // 앱은 그대로 돌아간다 — 트리가 자동으로 안 바뀔 뿐이다.
      this.#watcher = watch(root, { recursive: true }, (_event, filename) => {
        if (filename !== null && isHidden(filename)) return
        if (this.#timer !== null) clearTimeout(this.#timer)
        this.#timer = setTimeout(() => {
          this.#timer = null
          onChange()
        }, QUIET_MS)
      })
      // 감시가 죽어도 앱을 멈추지 않는다 (폴더가 지워지면 EPERM 이 온다)
      this.#watcher.on('error', () => this.dispose())
    } catch {
      this.#watcher = null
    }
  }

  dispose(): void {
    if (this.#timer !== null) clearTimeout(this.#timer)
    this.#timer = null
    this.#watcher?.close()
  }
}

/** 걸러 낼 디렉터리 안에서 온 변경인가 */
function isHidden(filename: string): boolean {
  // 재귀 감시의 filename 은 루트 기준 상대경로다 (예: 'node_modules/pkg/index.js')
  return filename.split(sep).some((segment) => SKIP.has(segment))
}
