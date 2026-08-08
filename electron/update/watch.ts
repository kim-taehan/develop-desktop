import { app } from 'electron'
import type { UpdateFound, UpdateStatus } from '../../shared/ipc/types'
import { checkForUpdate } from './check'

// 새 버전을 지켜본다: 실행할 때 한 번, 그 뒤 4시간마다.
//
// **조용히 갈아 끼우지 않는다.** 알리고, 한 번 눌러 내려받는 데까지가 전부다 —
// 서명이 없는 앱을 우리가 임의로 바꿔치기하면 무엇이 도는지 아무도 모르게 된다.

const INTERVAL_MS = 4 * 60 * 60 * 1000

/**
 * 개발 중에는 확인하지 않는다 — 버전이 늘 릴리스보다 낮아 켤 때마다 알림이 뜬다.
 * 손으로 확인해 보려면 이 환경변수를 준다.
 */
const FORCED = process.env['DEVDESK_UPDATE_FORCE'] === '1'

export class UpdateWatch {
  #timer: ReturnType<typeof setInterval> | null = null
  #checking = false
  #checkedAt = 0
  #found: UpdateFound | null = null
  #failure: string | null = null
  /**
   * 이번 실행에서 이미 알린 버전.
   *
   * 4시간마다 같은 말을 반복하면 알림이 배경 소음이 되어 정작 중요한 것을 놓친다
   * (작업 완료 알림이 프로젝트당 한 번인 것과 같은 이유). 앱을 다시 켜면 다시 알린다.
   */
  #notified: string | null = null

  constructor(
    private readonly current: string,
    private readonly onChange: (status: UpdateStatus) => void,
    private readonly notify: (found: UpdateFound) => void,
  ) {}

  status(): UpdateStatus {
    return {
      current: this.current,
      checking: this.#checking,
      checkedAt: this.#checkedAt,
      found: this.#found,
      failure: this.#failure,
    }
  }

  /** 스위치가 켜져 있으면 지금 한 번 보고 주기를 건다 */
  start(enabled: boolean): void {
    this.setEnabled(enabled)
  }

  setEnabled(enabled: boolean): void {
    if (this.#timer !== null) {
      clearInterval(this.#timer)
      this.#timer = null
    }
    if (!enabled) return

    void this.check()
    this.#timer = setInterval(() => void this.check(), INTERVAL_MS)
  }

  /** 설정의 「지금 확인」. 스위치와 무관하게 한 번 본다. */
  async checkNow(): Promise<void> {
    await this.check()
  }

  dispose(): void {
    if (this.#timer !== null) clearInterval(this.#timer)
    this.#timer = null
  }

  async #run(): Promise<void> {
    const result = await checkForUpdate(this.current)
    this.#checkedAt = Date.now()

    if (!result.ok) {
      this.#failure = result.reason
      return
    }

    this.#failure = null
    this.#found = result.found

    // 알림은 실행당 한 번. 설정 화면에는 계속 남아 있으므로 놓쳐도 되찾을 수 있다.
    if (result.found !== null && this.#notified !== result.found.version) {
      this.#notified = result.found.version
      this.notify(result.found)
    }
  }

  private async check(): Promise<void> {
    // 포장 안 한 앱은 버전이 늘 낮아 매번 알림이 뜬다
    if (!app.isPackaged && !FORCED) return
    // 「지금 확인」 을 두 번 누르거나, 느린 확인 중에 주기가 돌아도 한 번만
    if (this.#checking) return

    this.#checking = true
    this.onChange(this.status())
    try {
      await this.#run()
    } finally {
      this.#checking = false
      this.onChange(this.status())
    }
  }
}
