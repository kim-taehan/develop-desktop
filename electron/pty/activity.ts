// 터미널이 일하는 중인지 본다.
//
// **CLI 화면을 읽지 않는다.** 출력이 흐르면 작업 중, 조용해지면 대기로 본다 —
// TUI 를 파싱하면 CLI 가 화면을 바꿀 때마다 깨지고, 셋(claude·opencode·codex)을
// 각각 다루게 된다. 바이트 흐름은 셋 다 같다.
//
// **점과 알림은 기준이 다르다.** CLI 는 한 작업 안에서도 도구를 돌리거나 생각하며
// 자주 쉰다. 점 기준(짧은 침묵)으로 알리면 작업 하나가 알림 여러 개가 된다 —
// 알림은 훨씬 긴 침묵을 기다린다.
//
// **근사치다.** 출력 없이 오래 생각하는 구간은 대기로 보인다. 그래서 이 값으로
// 무언가를 막지 않는다 — 점을 하나 그리고 알림을 한 번 띄우는 데만 쓴다.

/** 점이 꺼지는 침묵. 짧아도 된다 — 화면이 조금 깜빡이는 것은 알림과 달리 방해가 아니다. */
const IDLE_MS = 1200

/**
 * 알림을 띄우기까지 기다리는 침묵.
 *
 * 도구 실행·생각 사이의 틈보다 길어야 한다. 짧으면 작업 하나가 알림 여러 개가 된다.
 */
const QUIET_MS = 6000

/**
 * 이보다 짧게 일한 것은 알리지 않는다.
 *
 * 글자를 치면 그 되울림도 출력이고, 짧은 답은 화면을 보고 있으면 그만이다.
 * 알림은 "한참 걸려서 자리를 떠났을 일" 에만 뜨면 된다.
 */
const MIN_WORK_MS = 8000

/**
 * 터미널 벨(0x07). 오면 그때는 확실한 신호이므로 바로 끝난 것으로 본다.
 *
 * 소스에 제어문자를 그대로 넣지 않는다 — 눈에 안 보여서 빈 문자열로 바뀌어도
 * 알아채지 못한다. 빈 문자열이면 `includes` 가 늘 참이 되어 모든 출력이 벨이 된다.
 */
const BELL = String.fromCharCode(7)

export interface ActivityHandlers {
  /** 작업 중 여부가 바뀌었다 (화면의 점) */
  onBusyChange(busy: boolean): void
  /** 한참 일하다 완전히 멈췄다 — 알릴 만한 완료 */
  onFinished(): void
}

export class ActivityWatch {
  /** 점이 켜져 있는가 */
  #busy = false
  /** 이번 작업 덩어리가 시작한 시각. null 이면 지금은 쉬고 있다 — 0 은 진짜 시각일 수 있다. */
  #workStartedAt: number | null = null
  /**
   * 마지막으로 출력이 온 시각.
   *
   * 일한 시간은 **여기까지** 로 잰다. 알림을 결정하는 시점까지 재면 침묵 시간이
   * 일한 시간에 섞여서, 글자 하나만 치고 가만히 둔 것도 오래 일한 것이 된다.
   */
  #lastSawAt = 0
  #idleTimer: ReturnType<typeof setTimeout> | null = null
  #quietTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly handlers: ActivityHandlers,
    private readonly now: () => number = Date.now,
  ) {}

  /** pty 출력이 올 때마다 부른다 */
  saw(chunk: string): void {
    // 작업 덩어리는 **완전히 조용해질 때까지** 이어진다 — 도구를 돌리는 틈에
    // 새 덩어리로 세면 8초를 넘기지 못해 아무것도 알리지 못한다
    const at = this.now()
    if (this.#workStartedAt === null) this.#workStartedAt = at
    this.#lastSawAt = at

    if (!this.#busy) {
      this.#busy = true
      this.handlers.onBusyChange(true)
    }

    if (this.#idleTimer !== null) clearTimeout(this.#idleTimer)
    if (this.#quietTimer !== null) clearTimeout(this.#quietTimer)

    // 벨은 기다리지 않는다 — CLI 가 "이제 네 차례" 라고 말한 것이다
    if (chunk.includes(BELL)) {
      this.#goIdle()
      this.#finish(true)
      return
    }

    this.#idleTimer = setTimeout(() => this.#goIdle(), IDLE_MS)
    this.#quietTimer = setTimeout(() => this.#finish(false), QUIET_MS)
  }

  dispose(): void {
    if (this.#idleTimer !== null) clearTimeout(this.#idleTimer)
    if (this.#quietTimer !== null) clearTimeout(this.#quietTimer)
    this.#idleTimer = null
    this.#quietTimer = null
    this.#busy = false
    this.#workStartedAt = null
  }

  #goIdle(): void {
    if (this.#idleTimer !== null) clearTimeout(this.#idleTimer)
    this.#idleTimer = null
    if (!this.#busy) return
    this.#busy = false
    this.handlers.onBusyChange(false)
  }

  #finish(bell: boolean): void {
    if (this.#quietTimer !== null) clearTimeout(this.#quietTimer)
    this.#quietTimer = null

    const startedAt = this.#workStartedAt
    if (startedAt === null) return
    this.#workStartedAt = null

    if (bell || this.#lastSawAt - startedAt >= MIN_WORK_MS) this.handlers.onFinished()
  }
}
