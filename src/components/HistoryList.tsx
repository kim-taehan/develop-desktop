import { useEffect, useState } from 'react'
import type { HistoryEntry } from '../../shared/ipc/types'
import { t, tf } from '../../shared/i18n/messages'

// claude 대화 목록.
//
// **고르면 지금 터미널이 그 대화로 다시 시작한다** (`claude --resume`).
// 돌아가던 대화는 끊긴다 — 그래서 행마다 그 사실을 적어 둔다. 새 창을 띄우는 방법이
// 없어서 이게 유일한 길이다.

export interface HistoryListProps {
  projectId: string
  /** claude 로 연 프로젝트가 아니면 목록 대신 사유를 보여준다 */
  available: boolean
  onResume: (sessionId: string) => void
}

export function HistoryList({
  projectId,
  available,
  onResume,
}: HistoryListProps): React.ReactElement {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)

  useEffect(() => {
    if (!available) return
    let cancelled = false
    // 열 때마다 다시 받는다 — 다른 창에서 대화가 늘었을 수 있다
    void window.dev.historyList(projectId).then((result) => {
      if (!cancelled) setEntries(result)
    })
    return () => {
      cancelled = true
    }
  }, [projectId, available])

  if (!available) {
    return <p className="history__empty">{t('Only available for projects opened with claude.')}</p>
  }
  if (entries === null) return <p className="history__empty">{t('Loading…')}</p>
  if (entries.length === 0) {
    return <p className="history__empty">{t('No conversations in this folder yet.')}</p>
  }

  return (
    <ul className="history">
      {entries.map((entry) => (
        <li key={entry.sessionId}>
          <button
            type="button"
            className="history__row"
            onClick={() => onResume(entry.sessionId)}
            title={tf('{0}\n\nPicking this restarts the terminal from that conversation', entry.title)}
          >
            <span className="history__title">{entry.title}</span>
            <span className="history__when">{when(entry.updatedAt)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** 언제인지는 대략만 안다 — 정확한 시각보다 "얼마 전"이 찾는 데 낫다 */
function when(epochMs: number): string {
  const minutes = Math.floor((Date.now() - epochMs) / 60_000)
  if (minutes < 1) return t('just now')
  if (minutes < 60) return tf('{0}m ago', minutes)

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return tf('{0}h ago', hours)

  const days = Math.floor(hours / 24)
  if (days < 30) return tf('{0}d ago', days)
  return new Date(epochMs).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })
}
