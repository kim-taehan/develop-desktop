import { useEffect, useRef, useState } from 'react'
import { t } from '../../shared/i18n/messages'

// 터미널 안에서 글자 찾기 (⌘F).
//
// 흘러간 출력에서 뭔가 찾을 방법이 스크롤뿐이었다. CLI 는 자기 화면을 자기가 그리므로
// 우리가 내용을 알지 못하고, 그래서 찾기는 **xterm 의 스크롤백**에 물어봐야 한다.
//
// **찾는 동안 터미널로 포커스를 돌려주지 않는다.** 한 글자 칠 때마다 CLI 에게도
// 그 글자가 가면 찾다가 명령을 보내게 된다. 대신 Enter 로 다음, ⇧Enter 로 이전,
// Esc 로 닫으면서 포커스를 돌려준다.

export interface TerminalFindProps {
  /** 아래로 찾기. 없으면 false. */
  onFind: (query: string, back: boolean) => boolean
  /** 강조를 지우고 터미널로 돌아간다 */
  onClose: () => void
}

export function TerminalFind({ onFind, onClose }: TerminalFindProps): React.ReactElement {
  const [query, setQuery] = useState('')
  /** 못 찾았는지. 빈 칸일 때는 아직 아무것도 안 물어본 것이라 표시하지 않는다. */
  const [missing, setMissing] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => input.current?.select(), [])

  const search = (back: boolean): void => {
    if (query === '') return
    setMissing(!onFind(query, back))
  }

  return (
    <div className="tfind" role="search">
      <input
        ref={input}
        type="text"
        className={`tfind__input${missing ? ' tfind__input--missing' : ''}`}
        value={query}
        placeholder={t('Find in terminal')}
        aria-label={t('Find in terminal')}
        onChange={(event) => {
          setQuery(event.target.value)
          setMissing(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
            return
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            search(event.shiftKey)
          }
        }}
      />
      <button type="button" className="tfind__step" title={t('Previous (⇧Enter)')} onClick={() => search(true)}>
        ↑
      </button>
      <button type="button" className="tfind__step" title={t('Next (Enter)')} onClick={() => search(false)}>
        ↓
      </button>
      <button type="button" className="tfind__close" title={t('Close (Esc)')} onClick={onClose}>
        ×
      </button>
    </div>
  )
}
