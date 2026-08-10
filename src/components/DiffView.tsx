import { useState } from 'react'
import type { DiffRow } from '../state/unifiedDiff'
import { tf } from '../../shared/i18n/messages'

// 파일 하나의 변경 내용.
//
// 수천 줄을 한꺼번에 그리면 화면이 멈춘다 — 앞부분만 그리고 나머지는 눌러서 편다.

const MAX_ROWS = 400

export function DiffView({ rows: all }: { rows: DiffRow[] }): React.ReactElement {
  const [showAll, setShowAll] = useState(false)

  const truncated = !showAll && all.length > MAX_ROWS
  const rows = truncated ? all.slice(0, MAX_ROWS) : all

  return (
    <div className="diff">
      <table className="diff__table">
        <tbody>
          {rows.map((row, index) => (
            <Row key={index} row={row} />
          ))}
        </tbody>
      </table>
      {truncated && (
        <button type="button" className="diff__more" onClick={() => setShowAll(true)}>
          {tf('▼ Show {0} more lines', all.length - MAX_ROWS)}
        </button>
      )}
    </div>
  )
}

function Row({ row }: { row: DiffRow }): React.ReactElement {
  if (row.kind === 'gap') {
    return (
      <tr className="diff__row diff__row--gap">
        <td className="diff__num" colSpan={2} />
        <td className="diff__text">⋮</td>
      </tr>
    )
  }

  const marker = row.kind === 'add' ? '+' : row.kind === 'del' ? '−' : ' '

  return (
    <tr className={`diff__row diff__row--${row.kind}`}>
      <td className="diff__num">{row.kind === 'add' ? '' : row.oldLine}</td>
      <td className="diff__num">{row.kind === 'del' ? '' : row.newLine}</td>
      <td className="diff__text">
        <span className="diff__marker">{marker}</span>
        {row.text}
      </td>
    </tr>
  )
}
