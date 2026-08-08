import { useCallback, useEffect, useRef, useState } from 'react'
import { EMPTY_GIT_STATE, type GitState } from '../../shared/git/state'

// git 상태. 패널을 열어 둔 동안만 읽는다 — 안 보는 패널 때문에 git 을 계속 돌릴 이유가 없다.
//
// 파일이 바뀌면 다시 읽는다(감시자가 알려준다). 다만 `.git` 자체는 감시에서 빠져 있어
// **CLI 가 커밋한 것은 바로 안 보인다** — 그래서 새로고침 버튼을 함께 둔다.

export interface GitStateApi {
  state: GitState
  loading: boolean
  refresh: () => void
}

export function useGitState(projectId: string, enabled: boolean): GitStateApi {
  const [state, setState] = useState<GitState>(EMPTY_GIT_STATE)
  const [loading, setLoading] = useState(false)
  /** 마지막으로 보낸 요청. 늦게 온 옛 응답을 버리는 데 쓴다. */
  const latest = useRef(0)

  const refresh = useCallback(() => {
    const ticket = ++latest.current
    setLoading(true)
    void window.dev.gitState(projectId).then((next) => {
      if (ticket !== latest.current) return
      setState(next)
      setLoading(false)
    })
  }, [projectId])

  useEffect(() => {
    if (!enabled) return
    refresh()
    return window.dev.onFilesChanged((changed) => {
      if (changed === projectId) refresh()
    })
  }, [enabled, projectId, refresh])

  return { state, loading, refresh }
}
