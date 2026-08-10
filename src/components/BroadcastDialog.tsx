import { useEffect, useState } from 'react'
import type { ProjectRecord } from '../../shared/projects/record'
import { CliBadge } from './CliBadge'
import { t, tf } from '../../shared/i18n/messages'

// 여러 프로젝트에 같은 지시를 한 번에 보낸다.
//
// **되돌릴 수 없는 일이다** — 보내면 각 CLI 가 실제로 일을 시작한다. 그래서 확인 대화상자를
// 따로 띄우는 대신 보내기 버튼에 개수를 박는다: 무엇을 하려는지 누르기 전에 보인다.
//
// 일하는 중인 곳은 기본으로 꺼 둔다. 글자를 밀어 넣으면 CLI 가 반쯤 받는다.
// 막지는 않는다 — 굳이 켜면 보낸다.

export interface BroadcastDialogProps {
  open: ProjectRecord[]
  /** 지금 일하고 있는 프로젝트들 */
  busy: ReadonlySet<string>
  /** 대상마다 한 번씩 부른다 */
  onSend: (projectIds: string[], text: string) => void
  onClose: () => void
}

export function BroadcastDialog({
  open,
  busy,
  onSend,
  onClose,
}: BroadcastDialogProps): React.ReactElement {
  const [text, setText] = useState('')
  // 마지막 선택을 기억하지 않는다 — 매번 다시 판단해야 하는 종류의 일이다
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(open.filter((project) => !busy.has(project.id)).map((project) => project.id)),
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (projectId: string): void => {
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(projectId)) next.delete(projectId)
      else next.add(projectId)
      return next
    })
  }

  const trimmed = text.trim()
  const targets = open.filter((project) => picked.has(project.id))
  const canSend = trimmed !== '' && targets.length > 0

  const send = (): void => {
    if (!canSend) return
    onSend(
      targets.map((project) => project.id),
      trimmed,
    )
    onClose()
  }

  return (
    <div className="modal" role="dialog" aria-label={t('Send to several projects')} onClick={onClose}>
      <div className="cast" onClick={(event) => event.stopPropagation()}>
        <h2 className="cast__title">{t('Send to several projects')}</h2>

        {/* 한 줄이다 — 여러 줄을 pty 에 쓰면 개행마다 전송으로 해석돼 프롬프트가 쪼개진다 */}
        <input
          className="cast__input"
          value={text}
          autoFocus
          placeholder={t('Instruction to send (one line)')}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') send()
          }}
          aria-label={t('Instruction to send')}
        />

        <ul className="cast__list">
          {open.map((project) => (
            <li key={project.id}>
              <label className="cast__row">
                <input
                  type="checkbox"
                  checked={picked.has(project.id)}
                  onChange={() => toggle(project.id)}
                />
                <CliBadge cli={project.cli} />
                <span className="cast__name">{project.name}</span>
                {busy.has(project.id) && <span className="cast__busy">{t('Working')}</span>}
              </label>
            </li>
          ))}
        </ul>

        <div className="cast__foot">
          <button type="button" className="cast__send" onClick={send} disabled={!canSend}>
            {tf('Send to {0}', targets.length)}
          </button>
          <button type="button" className="cast__cancel" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
