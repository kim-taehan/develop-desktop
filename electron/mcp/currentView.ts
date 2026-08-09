import type { ProjectView } from '../../shared/ipc/types'

// current_view 도구가 모델에게 돌려줄 말.
//
// **JSON 이 아니라 문장으로 준다.** 모델이 이걸로 하는 일은 "이거", "여기" 를 푸는
// 것이고, 그 판단에는 `lastViewedFile` 이 왜 중요한지가 함께 가야 한다. 필드만 던지면
// 모델은 activeTab 이 늘 terminal 인 것을 보고 화면을 못 본다고 결론 내린다.

export interface ViewReport {
  view: ProjectView | undefined
  /** 이 프로젝트가 지금 앞에 나와 있는 탭인지 */
  focused: boolean
}

export function describeView({ view, focused }: ViewReport): string {
  if (view === undefined) {
    return '아직 화면 상태를 받지 못했습니다. 사용자가 이 프로젝트를 보고 있지 않을 수 있습니다.'
  }

  const lines: string[] = []

  lines.push(
    focused
      ? '사용자가 지금 이 프로젝트를 보고 있습니다.'
      : '사용자는 지금 다른 프로젝트를 보고 있습니다 — 이 프로젝트는 뒤에 있습니다.',
  )

  if (view.activeTab === 'terminal') {
    lines.push('보고 있는 화면: claude 대화창')
    // 파일을 보는 동안에는 대화창이 가려진다. 그래서 사용자가 말을 거는 순간의
    // 활성 탭은 늘 terminal 이고, "이거" 는 그 직전에 보던 파일을 가리킨다.
    lines.push(
      view.lastViewedFile === null
        ? '직전에 본 파일: 없음'
        : `직전에 본 파일: ${view.lastViewedFile} — 사용자가 "이거", "여기", "이 파일" 이라고 하면 이것을 가리킬 가능성이 높습니다.`,
    )
  } else {
    lines.push(`보고 있는 파일: ${view.activeTab}`)
  }

  lines.push(
    view.openFiles.length === 0
      ? '열어 둔 파일 탭: 없음'
      : `열어 둔 파일 탭: ${view.openFiles.join(', ')}`,
  )

  // 이 줄이 이 도구를 만든 두 번째 이유다 — 모르고 고치면 사용자가 치던 것이 사라진다
  if (view.unsaved.length > 0) {
    lines.push(
      `⚠ 앱에서 편집 중이고 아직 저장하지 않은 파일: ${view.unsaved.join(', ')} — 디스크에는 옛 내용이 있습니다. 이 파일을 고치기 전에 사용자에게 저장을 요청하세요. 그냥 덮어쓰면 사용자가 화면에서 치던 내용이 사라집니다.`,
    )
  }

  return lines.join('\n')
}
