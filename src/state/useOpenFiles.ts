import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReadFileResult } from '../../shared/ipc/types'
import { parseUnifiedDiff, type DiffRow } from './unifiedDiff'
import { t, tf } from '../../shared/i18n/messages'

// 한 프로젝트에서 열어 둔 파일들과 지금 보고 있는 탭.
//
// 프로젝트마다 따로 산다 — 파일 탭이 프로젝트를 넘나들면 어느 프로젝트의
// 파일인지 알 수 없다.

export interface OpenFile {
  /**
   * 탭 식별자.
   *
   * 파일은 루트 기준 상대경로 그대로다. diff 는 `git:` 접두사가 붙는다 —
   * 같은 파일을 편집 탭과 diff 탭으로 함께 열 수 있어야 한다.
   */
  path: string
  text: string
  /** 연 시점의 수정 시각. 저장할 때 그 사이 바뀌었는지 판단하는 근거다. */
  mtimeMs?: number
  /** 편집 버퍼. `text` 와 다르면 아직 디스크에 안 닿았다. */
  draft?: string
  /**
   * 저장하려는데 그 사이 파일이 바뀌어 있었다.
   *
   * 이 표시가 서면 자동 저장을 멈춘다 — 안 그러면 글자를 칠 때마다 같은 실패를 알린다.
   * 탭을 다시 열면 새로 읽어 풀린다.
   */
  conflict?: boolean
  /** diff 로 연 탭. 있으면 내용 대신 이걸 그린다. */
  rows?: DiffRow[]
  /** 탭에 보일 이름. 없으면 경로의 마지막 조각을 쓴다. */
  label?: string
  /**
   * 열자마자 보여줄 줄 (1-indexed). 검색 결과에서 왔을 때만 실린다 —
   * 찾은 줄을 보여주는 대신 파일 맨 위를 보여주면 다시 찾아 내려가야 한다.
   */
  revealLine?: number
  /** 못 읽은 이유. 있으면 내용 대신 이걸 보여준다. */
  error?: string
}

/** diff 탭의 식별자를 만든다 */
export function diffTabKey(path: string): string {
  return `git:${path}`
}

/** 미저장 편집이 있는가 */
export function isDirty(file: OpenFile): boolean {
  return file.draft !== undefined && file.draft !== file.text
}

/** 활성 탭. 'terminal' 은 claude 화면이고, 그 외에는 파일 경로다. */
export type ActiveTab = 'terminal' | string

export interface OpenFilesApi {
  files: OpenFile[]
  active: ActiveTab
  /** 뷰어 탭으로 연다. `revealLine` 을 주면 그 줄이 보이게 스크롤한다 (검색 결과). */
  open: (path: string, revealLine?: number) => void
  /** 한 파일의 변경 내용을 탭으로 연다 */
  openDiff: (path: string, untracked: boolean) => void
  close: (path: string) => void
  select: (tab: ActiveTab) => void
  /** 편집 버퍼를 갱신한다. 타이핑이 멈추면 알아서 저장한다. */
  edit: (path: string, draft: string) => void
  /** 기다리던 자동 저장을 지금 실행한다 (포커스가 빠질 때·탭을 닫을 때). */
  flush: (path: string) => void
  /** 마지막 저장 실패 사유. 화면에 보이지 않는 실패라 알려야 한다. */
  error: string | null
}

/** 마지막 타이핑 뒤 이만큼 조용하면 저장한다. */
const AUTOSAVE_MS = 600

const READ_REASON: Record<string, string> = {
  not_allowed: 'This file cannot be opened',
  unreadable: 'Could not read it',
  too_large: 'Too large to open (over 512KB)',
  binary: 'Not a text file',
}

const WRITE_REASON: Record<string, string> = {
  not_allowed: 'This file cannot be saved',
  unwritable: 'Could not save it',
  stale: 'The file changed in the meantime — close the tab and reopen it to check',
}

export function useOpenFiles(projectId: string): OpenFilesApi {
  const [files, setFiles] = useState<OpenFile[]>([])
  const [active, setActive] = useState<ActiveTab>('terminal')
  const [error, setError] = useState<string | null>(null)

  // save 는 콜백 시점의 최신 목록이 필요하다 (setState 밖에서 파일을 찾는다)
  const filesRef = useRef(files)
  filesRef.current = files

  // 자동 저장 대기표 — 파일마다 하나. 새로 치면 앞의 것을 물린다.
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const open = useCallback(
    (path: string, revealLine?: number) => {
      setActive(path)
      // 이미 열려 있으면 탭을 새로 세우지 않는다 — 탭을 오가는 것이 흔하다.
      // 갈 줄만 갈아끼운다 — 안 그러면 같은 파일의 다음 검색 결과가 아무 데도 안 간다.
      setFiles((current) => {
        const known = current.find((file) => file.path === path)
        if (known === undefined) return [...current, { path, text: '', revealLine }]
        if (known.revealLine === revealLine) return current
        return current.map((file) => (file.path === path ? { ...file, revealLine } : file))
      })

      void window.dev.readFile(projectId, path).then((result) => {
        setFiles((current) =>
          current.map((file) =>
            // 내용이 오면 탭 객체를 통째로 갈아끼운다 — 갈 줄은 옮겨 심어야 살아남는다
            file.path === path ? { ...toFile(path, result), revealLine: file.revealLine } : file,
          ),
        )
      })
    },
    [projectId],
  )

  const openDiff = useCallback(
    (path: string, untracked: boolean) => {
      const key = diffTabKey(path)
      setActive(key)
      // diff 는 열 때마다 새로 읽는다 — 파일과 달리 그 사이에 또 바뀌었을 수 있다
      setFiles((current) =>
        current.some((file) => file.path === key)
          ? current
          : [...current, { path: key, text: '', label: tf('{0} (diff)', baseName(path)) }],
      )

      void window.dev.gitDiff(projectId, path, untracked).then((result) => {
        setFiles((current) =>
          current.map((file) =>
            file.path === key
              ? {
                  ...file,
                  rows: result.ok ? parseUnifiedDiff(result.patch) : [],
                  ...(result.ok ? {} : { error: result.reason }),
                }
              : file,
          ),
        )
      })
    },
    [projectId],
  )

  const save = useCallback(
    async (path: string) => {
      const file = filesRef.current.find((candidate) => candidate.path === path)
      if (file === undefined || file.draft === undefined || !isDirty(file)) return

      const result = await window.dev.writeFile(
        projectId,
        path,
        file.draft,
        file.mtimeMs ?? 0,
      )

      if (!result.ok) {
        setError(t(WRITE_REASON[result.reason] ?? 'Could not save it'))
        // 그 사이 바뀐 파일은 더 시도하지 않는다 — 칠 때마다 같은 실패를 알리게 된다.
        // 고친 내용은 화면에 그대로 두고, 탭을 다시 열면 새로 읽어 풀린다.
        if (result.reason === 'stale') {
          setFiles((current) =>
            current.map((candidate) =>
              candidate.path === path ? { ...candidate, conflict: true } : candidate,
            ),
          )
        }
        return
      }

      setError(null)
      // 쓴 내용을 text 로 끌어올려 미저장 표시를 지운다. draft 는 그대로 두고 계속 고친다.
      setFiles((current) =>
        current.map((candidate) =>
          candidate.path === path
            ? { ...candidate, text: candidate.draft ?? candidate.text, mtimeMs: result.mtimeMs }
            : candidate,
        ),
      )
    },
    [projectId],
  )

  // 타이머는 만들어질 때의 save 를 붙든다. 한 겹 두어 늘 최신 것을 부른다.
  const saveRef = useRef(save)
  saveRef.current = save

  // 저장은 타이핑이 멈춘 뒤 한 번만 한다. 글자마다 쓰면 claude 가 읽는 파일이
  // 반쯤 쓰다 만 상태로 계속 바뀐다.
  const edit = useCallback((path: string, draft: string) => {
    setFiles((current) =>
      current.map((file) => (file.path === path ? { ...file, draft } : file)),
    )

    if (filesRef.current.find((file) => file.path === path)?.conflict === true) return
    const waiting = timers.current.get(path)
    if (waiting !== undefined) clearTimeout(waiting)
    timers.current.set(
      path,
      setTimeout(() => {
        timers.current.delete(path)
        void saveRef.current(path)
      }, AUTOSAVE_MS),
    )
  }, [])

  const flush = useCallback((path: string) => {
    const waiting = timers.current.get(path)
    if (waiting === undefined) return
    clearTimeout(waiting)
    timers.current.delete(path)
    void saveRef.current(path)
  }, [])

  const close = useCallback(
    (path: string) => {
      // 닫으면 draft 도 사라진다 — 기다리던 저장이 있으면 먼저 쓴다
      flush(path)
      setFiles((current) => current.filter((file) => file.path !== path))
      // 보고 있던 탭을 닫으면 터미널로 돌아간다 — 남은 파일로 튀면 어디로 갔는지 모른다
      setActive((current) => (current === path ? 'terminal' : current))
    },
    [flush],
  )

  // 탭이나 창이 사라질 때 기다리던 저장을 **버리지 않고 지금 쓴다**.
  // 취소해 버리면 마지막으로 친 글자가 조용히 사라진다.
  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const [path, timer] of pending) {
        clearTimeout(timer)
        void saveRef.current(path)
      }
      pending.clear()
    }
  }, [])

  return { files, active, open, openDiff, close, select: setActive, edit, flush, error }
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path
}

function toFile(path: string, result: ReadFileResult): OpenFile {
  if (result.ok) return { path, text: result.text, mtimeMs: result.mtimeMs }
  return { path, text: '', error: t(READ_REASON[result.reason] ?? 'Could not open it') }
}
