import { useEffect } from 'react'
import type { CliKind } from '../../shared/cli'
import type { UpdateStatus } from '../../shared/ipc/types'
import type { Theme } from '../state/useTheme'
import { CliSelect } from './CliSelect'
import { ThemeSelect } from './ThemeSelect'
import { UpdateRow } from './UpdateRow'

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
  onInstallUpdate: () => void
  onRestartForUpdate: () => void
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
  onInstallUpdate,
  onRestartForUpdate,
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
          onInstall={onInstallUpdate}
          onRestart={onRestartForUpdate}
          // 「나중에」는 받아 둔 것을 그대로 두고 물러나는 것뿐이다 — 교체는 다음 종료 때
          onLater={onClose}
          onDownload={onDownloadUpdate}
        />

        <button type="button" className="settings__close" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  )
}
