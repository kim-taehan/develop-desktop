import { useState } from 'react'
import type { UpdateStatus } from '../../shared/ipc/types'
import { quarantineHint } from '../../shared/update/release'

// 설정의 업데이트 자리.
//
// 알림은 놓칠 수 있으므로 **여기가 지속되는 자리**다 — 새 버전이 있다는 사실은
// 설정을 열면 언제든 다시 보인다.
//
// 갈래가 둘이다. 스스로 설치할 수 있는 자리(macOS 포장판)에서는 앱이 직접 받아
// 갈아 끼운다. 그럴 수 없는 자리에서는 예전처럼 브라우저로 받는데, 그때는 미서명
// 앱이라 quarantine 을 지우는 한 줄이 함께 필요하다 — 안 알리면 받아 놓고 못 여는
// 자리에서 끝난다.

export interface UpdateRowProps {
  update: UpdateStatus
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  onCheck: () => void
  /** 앱이 직접 받아 설치 준비까지 */
  onInstall: () => void
  /** 받아 둔 것으로 지금 갈아 끼운다 */
  onRestart: () => void
  /** 「나중에」 — 받아 둔 것은 그대로 두고 설정을 닫는다. 교체는 다음 종료 때 일어난다. */
  onLater: () => void
  /** 브라우저로 받기 (스스로 설치할 수 없거나, 설치가 실패했을 때) */
  onDownload: () => void
}

export function UpdateRow({
  update,
  enabled,
  onEnabledChange,
  onCheck,
  onInstall,
  onRestart,
  onLater,
  onDownload,
}: UpdateRowProps): React.ReactElement {
  const install = update.install
  const found = update.found
  const isMac = navigator.userAgent.includes('Mac')

  const line =
    install.phase === 'ready'
      ? `새 버전 ${install.version ?? ''} 준비됨 — 다음에 끄면 갈아 끼웁니다`
      : found !== null
        ? `새 버전 ${found.version} — 지금은 ${update.current}`
        : update.failure !== null
          ? `확인하지 못했습니다: ${update.failure}`
          : update.checkedAt === 0
            ? `버전 ${update.current}`
            : `버전 ${update.current} — 최신입니다`

  const isNew = found !== null

  return (
    <div className="settings__row settings__row--stack">
      <span className="settings__label">
        업데이트
        <span className="settings__hint">
          {install.installable
            ? '실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 저절로 받지도 바꾸지도 않습니다 — 누르면 그때 받아서 갈아 끼웁니다.'
            : '실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 알리기만 하고 스스로 바꾸지 않습니다 — 내려받기를 누르면 브라우저가 이 기계에 맞는 설치 파일을 받습니다.'}
        </span>
      </span>

      <div className="update">
        <span className={`update__line${isNew ? ' update__line--new' : ''}`}>{line}</span>

        {install.phase === 'downloading' && <Progress percent={install.percent} />}

        {install.phase === 'failed' && install.error !== null && (
          <span className="update__error">설치하지 못했습니다: {install.error}</span>
        )}

        <div className="update__actions">
          {/* 받아 둔 것은 확인 쪽과 무관하게 쓸 수 있다 — 릴리스가 지워져도 이건 이미 손 안에 있다 */}
          {install.phase === 'ready' && (
            <>
              <button type="button" className="update__get" onClick={onRestart}>
                지금 재시작
              </button>
              <button type="button" className="update__check" onClick={onLater}>
                나중에
              </button>
            </>
          )}

          {isNew && install.installable && install.phase === 'idle' && (
            <button type="button" className="update__get" onClick={onInstall}>
              {found.version} 내려받아 설치
            </button>
          )}

          {isNew && install.installable && install.phase === 'failed' && (
            <>
              <button type="button" className="update__get" onClick={onInstall}>
                다시 시도
              </button>
              <button type="button" className="update__check" onClick={onDownload}>
                브라우저로 받기
              </button>
            </>
          )}

          {isNew && !install.installable && (
            <button type="button" className="update__get" onClick={onDownload}>
              {found.version} 내려받기
            </button>
          )}

          {install.phase !== 'downloading' && install.phase !== 'ready' && (
            <button
              type="button"
              className="update__check"
              disabled={update.checking}
              onClick={onCheck}
            >
              {update.checking ? '확인 중…' : '지금 확인'}
            </button>
          )}
        </div>

        {/* 브라우저로 받은 zip 에만 필요한 한 줄이다 — 앱이 직접 받은 것에는 표식이 안 붙는다 */}
        {isNew && isMac && (!install.installable || install.phase === 'failed') && (
          <Quarantine />
        )}

        <label className="update__auto">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onEnabledChange(event.target.checked)}
          />
          새 버전을 스스로 확인
        </label>
      </div>
    </div>
  )
}

/** 길이를 모르면(-1) 퍼센트 대신 받은 중이라는 것만 말한다 — 0% 로 두면 멈춘 것처럼 보인다 */
function Progress({ percent }: { percent: number }): React.ReactElement {
  const known = percent >= 0
  return (
    <div className="update__progress">
      <div className={`update__bar${known ? '' : ' update__bar--unknown'}`}>
        <span style={known ? { width: `${percent}%` } : undefined} />
      </div>
      <span className="update__percent">{known ? `${percent}%` : '받는 중…'}</span>
    </div>
  )
}

function Quarantine(): React.ReactElement {
  const [copied, setCopied] = useState(false)
  return (
    <div className="update__quarantine">
      <span className="update__hint">브라우저로 받았다면 한 번 실행해야 열립니다</span>
      <code>{quarantineHint()}</code>
      <button
        type="button"
        className="update__copy"
        onClick={() => {
          void navigator.clipboard.writeText(quarantineHint()).then(() => setCopied(true))
        }}
      >
        {copied ? '복사됨' : '복사'}
      </button>
    </div>
  )
}
