import type { ActiveTab, OpenFilesApi } from './useOpenFiles'

// 본문 탭 순환·닫기 — ←·→ 제스처와 ㄴ 제스처가 같은 경로를 쓴다.
//
// 순서는 화면의 탭 줄과 같다: claude → 파일들(연 순서). 양방향 래핑.

export function cycleTab(args: {
  active: ActiveTab
  /** 열린 파일 경로, 탭 순서대로 */
  files: readonly string[]
  direction: 1 | -1
}): ActiveTab {
  const order: ActiveTab[] = ['terminal', ...args.files]
  const index = order.indexOf(args.active)
  // 모르는 탭이면 claude 기준으로 센다 — 순환이 멈추는 것보다 낫다
  const from = index < 0 ? 0 : index
  return order[(from + args.direction + order.length) % order.length] ?? 'terminal'
}

export interface TabNavigation {
  next: () => void
  prev: () => void
  /** 활성 파일 탭을 닫는다. claude 탭이면 아무 것도 안 한다 — 창을 닫지 않는다. */
  closeActive: () => void
}

/** 렌더마다 부른다 — 상태가 없어 훅일 필요가 없다 */
export function tabNavigation(openFiles: OpenFilesApi): TabNavigation {
  const cycle = (direction: 1 | -1): void =>
    openFiles.select(
      cycleTab({
        active: openFiles.active,
        files: openFiles.files.map((file) => file.path),
        direction,
      }),
    )

  return {
    next: () => cycle(1),
    prev: () => cycle(-1),
    closeActive: () => {
      if (openFiles.active !== 'terminal') openFiles.close(openFiles.active)
    },
  }
}
