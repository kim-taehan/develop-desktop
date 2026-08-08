import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileEntry } from '../../shared/ipc/types'

// 파일 트리 상태. 펼친 디렉터리만 읽어 둔다 (지연 확장).
//
// 프로젝트마다 이 훅이 따로 산다 — 탭을 오가도 펼쳐 둔 자리가 그대로여야 한다.

/** 루트 기준 상대경로 → 그 디렉터리의 항목들. 루트는 빈 문자열 키를 쓴다. */
export type TreeChildren = Record<string, FileEntry[]>

export const ROOT = ''

export interface FileTreeApi {
  children: TreeChildren
  expanded: Set<string>
  loading: Set<string>
  toggle: (path: string) => void
}

export function useFileTree(projectId: string): FileTreeApi {
  const [children, setChildren] = useState<TreeChildren>({})
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState<Set<string>>(new Set())

  const load = useCallback(
    async (path: string) => {
      setLoading((current) => new Set(current).add(path))
      const entries = await window.dev.readDir(projectId, path)
      setChildren((current) => ({ ...current, [path]: entries }))
      setLoading((current) => {
        const next = new Set(current)
        next.delete(path)
        return next
      })
    },
    [projectId],
  )

  useEffect(() => {
    void load(ROOT)
  }, [load])

  // 폴더가 바뀌면 **읽어 둔 곳만** 다시 읽는다. 안 펼친 곳은 펼칠 때 어차피 새로 읽으므로
  // 지금 읽으면 화면에 안 보이는 것을 위해 디스크를 훑는 셈이다.
  //
  // children 을 의존성에 넣지 않으려고 ref 로 읽는다 — 넣으면 다시 읽을 때마다
  // 구독을 걸었다 풀어 그 사이의 변경을 놓친다.
  const loadedRef = useRef<string[]>([])
  loadedRef.current = Object.keys(children)

  useEffect(() => {
    return window.dev.onFilesChanged((changed) => {
      if (changed !== projectId) return
      for (const path of loadedRef.current) void load(path)
    })
  }, [projectId, load])

  const toggle = useCallback(
    (path: string) => {
      const open = expanded.has(path)
      setExpanded((current) => {
        const next = new Set(current)
        if (open) next.delete(path)
        else next.add(path)
        return next
      })
      // 한 번 읽은 디렉터리는 다시 읽지 않는다 — 접었다 펴는 것이 흔하다
      if (!open && children[path] === undefined) void load(path)
    },
    [expanded, children, load],
  )

  return { children, expanded, loading, toggle }
}
