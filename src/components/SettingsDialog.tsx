import { useEffect, useState } from 'react'
import type { CliKind } from '../../shared/cli'
import type { UpdateStatus } from '../../shared/ipc/types'
import type { Theme } from '../state/useTheme'
import { t, type Lang } from '../../shared/i18n/messages'
import { AdvancedSection, CliSection, DisplaySection, NotifySection } from './SettingsSections'
import { UpdateRow } from './UpdateRow'

// 설정 창 — 왼쪽 분류, 오른쪽 내용.
//
// 앱 전체에 걸리는 것만 둔다 — 프로젝트마다 다른 것(CLI·즐겨찾기)은 그 프로젝트를
// 여는 자리와 사이드바에 있다. 여기 모아 두면 "지금 어느 프로젝트 설정인가" 를
// 늘 되짚어야 한다.
//
// 처음에는 한 줄로 쌓았다. 항목이 여섯이 되며 설명까지 세로로 길어져 스크롤 없이는
// 아래가 안 보였다. **채울 수 있는 분류만 둔다** — 눌러도 빈 화면이 나오는 항목은 없다.

export type SettingsSection = 'display' | 'notify' | 'cli' | 'advanced' | 'update'

// 라벨은 렌더 시점에 t() 로 뽑는다 — 언어를 바꾸면 즉시 반영돼야 하므로 상수로 굳히지 않는다.
const SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: 'display', label: 'Display' },
  { id: 'notify', label: 'Notifications' },
  { id: 'cli', label: 'CLI' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'update', label: 'Updates' },
]

export interface SettingsDialogProps {
  notifyEnabled: boolean
  defaultCli: CliKind
  skipPermissions: boolean
  mcpEnabled: boolean
  theme: Theme
  lang: Lang
  update: UpdateStatus
  updateCheckEnabled: boolean
  onNotifyChange: (enabled: boolean) => void
  onDefaultCliChange: (cli: CliKind) => void
  onSkipPermissionsChange: (enabled: boolean) => void
  onMcpEnabledChange: (enabled: boolean) => void
  onThemeChange: (theme: Theme) => void
  onLangChange: (lang: Lang) => void
  onUpdateCheckChange: (enabled: boolean) => void
  onCheckUpdate: () => void
  onDownloadUpdate: () => void
  onInstallUpdate: () => void
  onRestartForUpdate: () => void
  onClose: () => void
  /** 열자마자 보여줄 분류 — 「업데이트 확인…」 은 그 줄을 보여주러 연다 */
  initialSection?: SettingsSection
}

export function SettingsDialog(props: SettingsDialogProps): React.ReactElement {
  const [section, setSection] = useState<SettingsSection>(props.initialSection ?? 'display')

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') props.onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [props.onClose])

  const current = SECTIONS.find((candidate) => candidate.id === section)

  return (
    <div className="modal" role="dialog" aria-label={t('Settings')} onClick={props.onClose}>
      <div className="settings" onClick={(event) => event.stopPropagation()}>
        <h2 className="settings__title">{t('Settings')}</h2>

        <div className="settings__body">
          <nav className="settings__nav" aria-label={t('Settings categories')}>
            {SECTIONS.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                aria-current={candidate.id === section}
                className={`settings__navitem${
                  candidate.id === section ? ' settings__navitem--on' : ''
                }`}
                onClick={() => setSection(candidate.id)}
              >
                {t(candidate.label)}
              </button>
            ))}
          </nav>

          {/* 분류를 바꾸면 스크롤도 처음으로 돌아가야 한다 — key 로 갈아 끼운다 */}
          <div className="settings__pane" key={section}>
            <h3 className="settings__heading">{t(current?.label ?? '')}</h3>

            {section === 'display' && (
              <DisplaySection
                theme={props.theme}
                onThemeChange={props.onThemeChange}
                lang={props.lang}
                onLangChange={props.onLangChange}
              />
            )}
            {section === 'notify' && (
              <NotifySection
                notifyEnabled={props.notifyEnabled}
                onNotifyChange={props.onNotifyChange}
              />
            )}
            {section === 'cli' && (
              <CliSection
                defaultCli={props.defaultCli}
                onDefaultCliChange={props.onDefaultCliChange}
              />
            )}
            {section === 'advanced' && (
              <AdvancedSection
                skipPermissions={props.skipPermissions}
                onSkipPermissionsChange={props.onSkipPermissionsChange}
                mcpEnabled={props.mcpEnabled}
                onMcpEnabledChange={props.onMcpEnabledChange}
              />
            )}
            {section === 'update' && (
              <UpdateRow
                update={props.update}
                enabled={props.updateCheckEnabled}
                onEnabledChange={props.onUpdateCheckChange}
                onCheck={props.onCheckUpdate}
                onInstall={props.onInstallUpdate}
                onRestart={props.onRestartForUpdate}
                // 「나중에」는 받아 둔 것을 그대로 두고 물러나는 것뿐이다 — 교체는 다음 종료 때
                onLater={props.onClose}
                onDownload={props.onDownloadUpdate}
              />
            )}
          </div>
        </div>

        {/* 스크롤하는 내용 밖에 둔다 — 안에 두면 아래로 내려야 닫기가 보인다 */}
        <div className="settings__foot">
          <button type="button" className="settings__close" onClick={props.onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    </div>
  )
}
