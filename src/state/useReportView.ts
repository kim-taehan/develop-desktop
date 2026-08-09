import { useEffect, useRef } from 'react'
import { isDirty, type OpenFilesApi } from './useOpenFiles'

// 무엇을 보고 있는지 메인에 알린다. MCP 의 current_view 도구가 이걸 읽는다.
//
// 화면 상태의 주인은 렌더러다 — 열어 둔 탭은 메인이 알 길이 없으므로 바뀔 때마다
// 밀어 준다.

export function useReportView(projectId: string, files: OpenFilesApi): void {
  /**
   * 마지막으로 본 파일. **claude 화면으로 돌아와도 남는다.**
   *
   * 파일을 보는 동안 대화창은 가려져 있으므로, 사용자가 claude 에게 말을 거는 순간의
   * 활성 탭은 언제나 terminal 이다. "이거 고쳐줘" 의 '이거' 는 지금 보는 탭이 아니라
   * 방금까지 보던 파일이라, 이 자국이 없으면 가리키는 말을 풀 수가 없다.
   */
  const lastViewed = useRef<string | null>(null)
  if (files.active !== 'terminal') lastViewed.current = files.active

  const { active, files: open } = files
  useEffect(() => {
    window.dev.reportView(projectId, {
      activeTab: active,
      openFiles: open.map((file) => file.path),
      lastViewedFile: lastViewed.current,
      unsaved: open.filter(isDirty).map((file) => file.path),
    })
  }, [projectId, active, open])
}
