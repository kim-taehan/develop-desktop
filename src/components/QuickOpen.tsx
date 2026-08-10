import { useEffect, useMemo, useRef, useState } from 'react'
import { fuzzyMatch } from '../state/fuzzy'
import { t } from '../../shared/i18n/messages'

// 파일 찾기 (⌘P).
//
// 트리를 펼쳐 내려가는 것보다 빠르다. 목록은 열 때 한 번만 받아 온다 —
// 글자를 칠 때마다 다시 훑으면 큰 저장소에서 멈춘다.

const MAX_SHOWN = 40

export interface QuickOpenProps {
  projectId: string
  onOpen: (path: string) => void
  onClose: () => void
}

export function QuickOpen({ projectId, onOpen, onClose }: QuickOpenProps): React.ReactElement {
  const [files, setFiles] = useState<string[] | null>(null)
  const [truncated, setTruncated] = useState(false)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    void window.dev.listFiles(projectId).then((result) => {
      setFiles(result.files)
      setTruncated(result.truncated)
    })
  }, [projectId])

  const hits = useMemo(() => {
    if (files === null) return []
    if (query.trim() === '') return files.slice(0, MAX_SHOWN)

    return files
      .map((file) => ({ file, match: fuzzyMatch(query.trim(), file) }))
      .filter((entry) => entry.match !== null)
      .sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0))
      .slice(0, MAX_SHOWN)
      .map((entry) => entry.file)
  }, [files, query])

  // 목록이 바뀌면 커서를 맨 위로 — 안 그러면 엉뚱한 파일이 열린다
  useEffect(() => setCursor(0), [query])

  const pick = (path: string): void => {
    onOpen(path)
    onClose()
  }

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') return onClose()
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor((value) => Math.min(value + 1, hits.length - 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor((value) => Math.max(value - 1, 0))
    }
    if (event.key === 'Enter') {
      const picked = hits[cursor]
      if (picked !== undefined) pick(picked)
    }
  }

  return (
    <div className="modal" role="dialog" aria-label={t('Find a file')} onClick={onClose}>
      <div className="palette" onClick={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette__input"
          value={query}
          placeholder={t('File name')}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t('File name')}
        />

        {files === null ? (
          <div className="palette__empty">{t('Scanning files…')}</div>
        ) : hits.length === 0 ? (
          <div className="palette__empty">{t('No matching files')}</div>
        ) : (
          <ul className="palette__list">
            {hits.map((file, index) => (
              <li key={file}>
                <button
                  type="button"
                  className={`palette__item${index === cursor ? ' palette__item--on' : ''}`}
                  onMouseEnter={() => setCursor(index)}
                  onClick={() => pick(file)}
                >
                  <span className="palette__name">{baseName(file)}</span>
                  <span className="palette__path">{file}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* 잘렸다는 사실을 감추지 않는다 — 없는 줄 알면 다시 찾지 않는다 */}
        {truncated && <div className="palette__note">{t('Too many files — only some were scanned')}</div>}
      </div>
    </div>
  )
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path
}
