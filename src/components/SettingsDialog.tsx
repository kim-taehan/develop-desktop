import { useEffect, useState } from 'react'
import type { CliKind } from '../../shared/cli'
import type { UpdateStatus } from '../../shared/ipc/types'
import { quarantineHint } from '../../shared/update/release'
import type { Theme } from '../state/useTheme'
import { CliSelect } from './CliSelect'
import { ThemeSelect } from './ThemeSelect'

// 설정 창.
//
// 앱 전체에 걸리는 것만 둔다 — 프로젝트마다 다른 것(CLI·즐겨찾기)은 그 프로젝트를
// 여는 자리와 사이드바에 있다. 여기 모아 두면 "지금 어느 프로젝트 설정인가" 를
// 늘 되짚어야 한다.

export interface SettingsDialogProps {
  notifyEnabled: boolean
  defaultCli: CliKind
  skipPermissions: boolean
  mcpEnabled: boolean
  theme: Theme
  update: UpdateStatus
  updateCheckEnabled: boolean
  onNotifyChange: (enabled: boolean) => void
  onDefaultCliChange: (cli: CliKind) => void
  onSkipPermissionsChange: (enabled: boolean) => void
  onMcpEnabledChange: (enabled: boolean) => void
  onThemeChange: (theme: Theme) => void
  onUpdateCheckChange: (enabled: boolean) => void
  onCheckUpdate: () => void
  onDownloadUpdate: () => void
  onClose: () => void
}

export function SettingsDialog({
  notifyEnabled,
  defaultCli,
  skipPermissions,
  mcpEnabled,
  theme,
  update,
  updateCheckEnabled,
  onNotifyChange,
  onDefaultCliChange,
  onSkipPermissionsChange,
  onMcpEnabledChange,
  onThemeChange,
  onUpdateCheckChange,
  onCheckUpdate,
  onDownloadUpdate,
  onClose,
}: SettingsDialogProps): React.ReactElement {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal" role="dialog" aria-label="설정" onClick={onClose}>
      <div className="settings" onClick={(event) => event.stopPropagation()}>
        <h2 className="settings__title">설정</h2>

        <div className="settings__row settings__row--stack">
          <span className="settings__label">
            UI 테마
            <span className="settings__hint">
              고른 색이 다음 실행에도 남습니다. 터미널 배경도 함께 따라갑니다.
            </span>
          </span>
          <ThemeSelect value={theme} onChange={onThemeChange} />
        </div>

        <label className="settings__row">
          <span className="settings__label">
            작업 완료 알림
            <span className="settings__hint">
              안 보는 탭의 작업이 끝나면 알립니다. 출력이 흐르는지로만 판단하는
              근사치라, 오래 생각하는 구간을 끝난 것으로 볼 수 있습니다.
            </span>
          </span>
          <input
            type="checkbox"
            checked={notifyEnabled}
            onChange={(event) => onNotifyChange(event.target.checked)}
          />
        </label>

        <div className="settings__row">
          <span className="settings__label">
            기본 CLI
            <span className="settings__hint">
              새 폴더를 열 때 미리 고를 CLI. 이미 연 프로젝트는 그대로입니다.
            </span>
          </span>
          <CliSelect value={defaultCli} onChange={onDefaultCliChange} label="" />
        </div>

        <label className="settings__row">
          <span className="settings__label">
            퍼미션 건너뛰기
            <span className="settings__hint">
              Claude Code 를 --dangerously-skip-permissions 로 띄웁니다. 파일 수정도 명령
              실행도 묻지 않습니다. 다음에 시작하는 터미널부터 적용되고, 지금 돌고 있는
              것은 그대로입니다.
            </span>
          </span>
          <input
            type="checkbox"
            checked={skipPermissions}
            onChange={(event) => onSkipPermissionsChange(event.target.checked)}
          />
        </label>

        <label className="settings__row">
          <span className="settings__label">
            앱 조작 도구 (MCP)
            <span className="settings__hint">
              Claude Code 가 이 앱의 파일을 화면에 열 수 있게 합니다. 켜면 127.0.0.1 에만
              들리는 서버가 하나 뜨고, 끄면 그 포트도 닫힙니다. 다음에 시작하는 터미널부터
              도구가 붙습니다.
            </span>
          </span>
          <input
            type="checkbox"
            checked={mcpEnabled}
            onChange={(event) => onMcpEnabledChange(event.target.checked)}
          />
        </label>

        <UpdateRow
          update={update}
          enabled={updateCheckEnabled}
          onEnabledChange={onUpdateCheckChange}
          onCheck={onCheckUpdate}
          onDownload={onDownloadUpdate}
        />

        <button type="button" className="settings__close" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  )
}

interface UpdateRowProps {
  update: UpdateStatus
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  onCheck: () => void
  onDownload: () => void
}

/**
 * 업데이트 자리.
 *
 * 알림은 놓칠 수 있으므로 **여기가 지속되는 자리**다 — 새 버전이 있다는 사실은
 * 설정을 열면 언제든 다시 보인다.
 *
 * macOS 는 내려받기만으로 끝나지 않는다. 미서명 앱이라 브라우저로 받은 zip 은
 * quarantine 표식이 붙어 "손상되었기 때문에 열 수 없습니다" 로 막힌다 — 그 한 줄을
 * 함께 보여주지 않으면 받아 놓고 못 여는 자리에서 끝난다.
 */
function UpdateRow({
  update,
  enabled,
  onEnabledChange,
  onCheck,
  onDownload,
}: UpdateRowProps): React.ReactElement {
  const [copied, setCopied] = useState(false)
  const isMac = navigator.userAgent.includes('Mac')

  const line =
    update.found !== null
      ? `새 버전 ${update.found.version} — 지금은 ${update.current}`
      : update.failure !== null
        ? `확인하지 못했습니다: ${update.failure}`
        : update.checkedAt === 0
          ? `버전 ${update.current}`
          : `버전 ${update.current} — 최신입니다`

  return (
    <div className="settings__row settings__row--stack">
      <span className="settings__label">
        업데이트
        <span className="settings__hint">
          실행할 때와 4시간마다 GitHub 릴리스를 봅니다. 알리기만 하고 스스로 바꾸지
          않습니다 — 내려받기를 누르면 브라우저가 이 기계에 맞는 설치 파일을 받습니다.
        </span>
      </span>

      <div className="update">
        <span className={`update__line${update.found !== null ? ' update__line--new' : ''}`}>
          {line}
        </span>

        <div className="update__actions">
          {update.found !== null && (
            <button type="button" className="update__get" onClick={onDownload}>
              {update.found.version} 내려받기
            </button>
          )}
          <button type="button" className="update__check" disabled={update.checking} onClick={onCheck}>
            {update.checking ? '확인 중…' : '지금 확인'}
          </button>
        </div>

        {update.found !== null && isMac && (
          <div className="update__quarantine">
            <span className="update__hint">받은 뒤 한 번 실행해야 열립니다</span>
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
