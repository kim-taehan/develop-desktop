import { useCallback, useEffect, useRef, useState } from 'react'
import type { SearchMatch } from '../../shared/ipc/types'
import { t, tf } from '../../shared/i18n/messages'

// 내용 검색 (⌘⇧F).
//
// 치는 대로 찾되 **잠깐 멈췄을 때만** 돈다 (디바운스).
// 파일을 전부 읽는 일이라 글자마다 돌리면 큰 저장소에서 앱이 멈춘다.
//
// 늦게 도착한 옛 응답은 버린다 — 'ab' 결과가 'abc' 결과를 덮으면
// 지금 친 것과 다른 목록을 보게 된다.

export interface SearchPanelProps {
  projectId: string
  /** 찾은 줄까지 함께 넘긴다 — 화면에 `:12` 를 보여주고 1 번 줄을 열면 거짓말이 된다 */
  onOpen: (path: string, line: number) => void
  onClose: () => void
}

type State =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; matches: SearchMatch[]; truncated: boolean }

/** 이보다 짧으면 결과가 너무 많아 쓸모없다 */
const MIN_QUERY = 2
/** 이만큼 멈추면 찾는다. 짧으면 글자마다 도는 것과 다르지 않다. */
const DEBOUNCE_MS = 300

export function SearchPanel({
  projectId,
  onOpen,
  onClose,
}: SearchPanelProps): React.ReactElement {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ status: 'idle' })
  const inputRef = useRef<HTMLInputElement>(null)
  /** 마지막으로 보낸 요청. 늦게 온 옛 응답을 버리는 데 쓴다. */
  const latest = useRef(0)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const run = useCallback(
    async (text: string) => {
      const needle = text.trim()
      if (needle.length < MIN_QUERY) {
        setState({ status: 'idle' })
        return
      }

      const ticket = ++latest.current
      setState({ status: 'searching' })
      const result = await window.dev.searchText(projectId, needle)

      // 그 사이 더 친 글자가 있으면 이 결과는 옛것이다
      if (ticket !== latest.current) return
      setState({ status: 'done', matches: result.matches, truncated: result.truncated })
    },
    [projectId],
  )

  // 잠깐 멈췄을 때만 찾는다
  useEffect(() => {
    const timer = setTimeout(() => void run(query), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query, run])

  return (
    <div className="modal" role="dialog" aria-label={t('Search contents')} onClick={onClose}>
      <div className="palette palette--wide" onClick={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette__input"
          value={query}
          placeholder={t('Text to find')}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onClose()
            // 기다리지 않고 지금 찾고 싶을 때
            if (event.key === 'Enter') void run(query)
          }}
          aria-label={t('Text to find')}
        />

        {state.status === 'idle' && (
          <div className="palette__empty">
            {query.trim() === '' ? t('Type what you want to find') : tf('Type at least {0} characters', MIN_QUERY)}
          </div>
        )}
        {state.status === 'searching' && <div className="palette__empty">{t('Searching…')}</div>}
        {state.status === 'done' && state.matches.length === 0 && (
          <div className="palette__empty">{t('Nothing found')}</div>
        )}

        {state.status === 'done' && state.matches.length > 0 && (
          <>
            <div className="palette__note">{tf('{0} hits', state.matches.length)}</div>
            <ul className="palette__list">
              {state.matches.map((match, index) => (
                <li key={`${match.file}-${match.line}-${index}`}>
                  <button
                    type="button"
                    className="palette__item"
                    onClick={() => {
                      onOpen(match.file, match.line)
                      onClose()
                    }}
                  >
                    <span className="palette__where">
                      {match.file}
                      <span className="palette__line">:{match.line}</span>
                    </span>
                    <span className="palette__preview">{match.preview}</span>
                  </button>
                </li>
              ))}
            </ul>
            {/* 잘렸다는 사실을 감추지 않는다 */}
            {state.truncated && <div className="palette__note">{t('Many results — showing only some')}</div>}
          </>
        )}
      </div>
    </div>
  )
}
