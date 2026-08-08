import { describe, expect, it, vi } from 'vitest'
import { ActivityWatch } from './activity'

/** 시간을 우리가 쥐고 돌린다 — 실제로 1.2초 기다리는 테스트는 느리고 흔들린다 */
function harness(): {
  watch: ActivityWatch
  busy: boolean[]
  finished: () => number
  tick: (ms: number) => void
} {
  vi.useFakeTimers()
  let clock = 0
  const busy: boolean[] = []
  let finishedCount = 0

  const watch = new ActivityWatch(
    {
      onBusyChange: (value) => busy.push(value),
      onFinished: () => {
        finishedCount += 1
      },
    },
    () => clock,
  )

  return {
    watch,
    busy,
    finished: () => finishedCount,
    tick: (ms) => {
      clock += ms
      vi.advanceTimersByTime(ms)
    },
  }
}

describe('ActivityWatch', () => {
  it('출력이 오면 작업 중, 조용해지면 점이 꺼진다', () => {
    const { watch, busy, tick } = harness()

    watch.saw('일하는 중…')
    expect(busy).toEqual([true])

    tick(1500)
    expect(busy).toEqual([true, false])
  })

  it('출력이 이어지는 동안은 대기로 넘어가지 않는다', () => {
    const { watch, busy, tick } = harness()

    watch.saw('a')
    tick(1000)
    watch.saw('b')
    tick(1000)
    expect(busy).toEqual([true])

    tick(500)
    expect(busy).toEqual([true, false])
  })

  it('짧게 끝난 것은 알리지 않는다 — 타이핑 되울림까지 알리면 시끄럽다', () => {
    const { watch, finished, tick } = harness()

    watch.saw('x') // 글자 하나 치고 끝
    tick(8000)
    expect(finished()).toBe(0)
  })

  it('한참 일하다 완전히 멈추면 알린다', () => {
    const { watch, finished, tick } = harness()

    for (let index = 0; index < 10; index++) {
      watch.saw('계속')
      tick(1000)
    }
    expect(finished()).toBe(0) // 아직 침묵이 짧다

    tick(6000)
    expect(finished()).toBe(1)
  })

  it('도구를 돌리는 틈에는 알리지 않는다 — 이것 때문에 알림이 쌓였다', () => {
    const { watch, finished, tick } = harness()

    // 3초 일하고 2초 쉬기를 되풀이한다 (claude 가 도구를 돌리는 모양)
    for (let round = 0; round < 4; round++) {
      for (let index = 0; index < 3; index++) {
        watch.saw('작업')
        tick(1000)
      }
      tick(2000) // 점은 꺼지지만 알림은 아직 아니다
    }
    expect(finished()).toBe(0)

    // 정말 멈춘 뒤에 딱 한 번
    tick(6000)
    expect(finished()).toBe(1)
  })

  it('틈이 있어도 한 덩어리로 이어 센다', () => {
    const { watch, finished, tick } = harness()

    watch.saw('앞')
    tick(5000) // 5초 쉼 — 침묵 기준(6초)에 못 미쳐 아직 같은 덩어리다
    watch.saw('중간')
    tick(5000)
    watch.saw('뒤') // 첫 출력부터 여기까지 10초 — 덩어리를 새로 셌다면 못 넘긴다
    tick(6000)

    expect(finished()).toBe(1)
  })

  it('벨이 오면 기다리지 않고 바로 알린다', () => {
    const { watch, busy, finished } = harness()

    watch.saw('짧게 일했지만 벨이 왔다')
    expect(finished()).toBe(1)
    expect(busy).toEqual([true, false])
  })

  it('닫으면 기다리던 알림이 사라진다', () => {
    const { watch, finished, tick } = harness()

    for (let index = 0; index < 10; index++) {
      watch.saw('계속')
      tick(1000)
    }
    watch.dispose()
    tick(8000)

    expect(finished()).toBe(0)
  })
})
