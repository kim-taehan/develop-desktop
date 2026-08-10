import { useState } from 'react'
import type { UpdateStatus } from '../../shared/ipc/types'
import { quarantineHint } from '../../shared/update/release'
import { t, tf } from '../../shared/i18n/messages'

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
      ? tf('Version {0} is ready — it will be swapped in the next time you quit', install.version ?? '')
      : found !== null
        ? tf('New version {0} — you are on {1}', found.version, update.current)
        : update.failure !== null
          ? tf('Could not check: {0}', update.failure)
          : update.checkedAt === 0
            ? tf('Version {0}', update.current)
            : tf('Version {0} — up to date', update.current)

  const isNew = found !== null

  return (
    <div className="settings__row settings__row--stack">
      {/* 분류 제목이 이미 「업데이트」라 이름을 되풀이하지 않는다 — 설명만 둔다 */}
      <span className="settings__label">
        <span className="settings__hint">
          {install.installable
            ? t(
                'Checks GitHub releases at startup and every 4 hours. It neither downloads nor replaces on its own — press the button and it fetches and swaps then.',
              )
            : t(
                'Checks GitHub releases at startup and every 4 hours. It only tells you and never replaces itself — press download and your browser fetches the installer for this machine.',
              )}
        </span>
      </span>

      <div className="update">
        <span className={`update__line${isNew ? ' update__line--new' : ''}`}>{line}</span>

        {install.phase === 'downloading' && <Progress percent={install.percent} />}

        {install.phase === 'failed' && install.error !== null && (
          <span className="update__error">{tf('Could not install: {0}', install.error)}</span>
        )}

        <div className="update__actions">
          {/* 받아 둔 것은 확인 쪽과 무관하게 쓸 수 있다 — 릴리스가 지워져도 이건 이미 손 안에 있다 */}
          {install.phase === 'ready' && (
            <>
              <button type="button" className="update__get" onClick={onRestart}>
                {t('Restart now')}
              </button>
              <button type="button" className="update__check" onClick={onLater}>
                {t('Later')}
              </button>
            </>
          )}

          {isNew && install.installable && install.phase === 'idle' && (
            <button type="button" className="update__get" onClick={onInstall}>
              {tf('Download and install {0}', found.version)}
            </button>
          )}

          {isNew && install.installable && install.phase === 'failed' && (
            <>
              <button type="button" className="update__get" onClick={onInstall}>
                {t('Try again')}
              </button>
              <button type="button" className="update__check" onClick={onDownload}>
                {t('Download in browser')}
              </button>
            </>
          )}

          {isNew && !install.installable && (
            <button type="button" className="update__get" onClick={onDownload}>
              {tf('Download {0}', found.version)}
            </button>
          )}

          {install.phase !== 'downloading' && install.phase !== 'ready' && (
            <button
              type="button"
              className="update__check"
              disabled={update.checking}
              onClick={onCheck}
            >
              {update.checking ? t('Checking…') : t('Check now')}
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
          {t('Check for new versions automatically')}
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
      <span className="update__percent">{known ? `${percent}%` : t('Downloading…')}</span>
    </div>
  )
}

function Quarantine(): React.ReactElement {
  const [copied, setCopied] = useState(false)
  return (
    <div className="update__quarantine">
      <span className="update__hint">{t('If you downloaded it in a browser, run this once to open it')}</span>
      <code>{quarantineHint()}</code>
      <button
        type="button"
        className="update__copy"
        onClick={() => {
          void navigator.clipboard.writeText(quarantineHint()).then(() => setCopied(true))
        }}
      >
        {copied ? t('Copied') : t('Copy')}
      </button>
    </div>
  )
}
