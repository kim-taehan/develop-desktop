import type { CliKind } from '../../shared/cli'
import type { Theme } from '../state/useTheme'
import { LANGS, LANG_LABEL, t, type Lang } from '../../shared/i18n/messages'
import { CliSelect } from './CliSelect'
import { ThemeSelect } from './ThemeSelect'

// 설정 창의 오른쪽 내용들. 왼쪽 분류마다 한 덩이씩.
//
// 창 뼈대(SettingsDialog)와 나눠 둔 이유는 분류가 늘어날 때 여기만 자라기 때문이다.
// 각 덩이는 **자기가 쓰는 것만** 받는다 — 창이 props 스무 개를 그대로 흘려보내면
// 분류를 나눈 값이 없다.

export function DisplaySection({
  theme,
  onThemeChange,
  lang,
  onLangChange,
}: {
  theme: Theme
  onThemeChange: (theme: Theme) => void
  lang: Lang
  onLangChange: (lang: Lang) => void
}): React.ReactElement {
  return (
    <>
      <div className="settings__row settings__row--stack">
        <span className="settings__label">
          {t('UI theme')}
          <span className="settings__hint">
            {t('Your choice persists across restarts. The terminal background follows it too.')}
          </span>
        </span>
        <ThemeSelect value={theme} onChange={onThemeChange} />
      </div>

      <label className="settings__row">
        <span className="settings__label">
          {t('UI language')}
          <span className="settings__hint">{t('The interface text changes as soon as you choose.')}</span>
        </span>
        {/* 항목마다 색 네모를 넣는 테마와 달리 글자뿐이라 네이티브 select 로 충분하다 */}
        <select
          className="settings__select"
          value={lang}
          onChange={(event) => onLangChange(event.target.value as Lang)}
        >
          {LANGS.map((code) => (
            <option key={code} value={code}>
              {/* 언어 이름은 그 언어로 적는다 — 못 읽는 언어로 적으면 되돌아올 수 없다 */}
              {LANG_LABEL[code]}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

export function NotifySection({
  notifyEnabled,
  onNotifyChange,
}: {
  notifyEnabled: boolean
  onNotifyChange: (enabled: boolean) => void
}): React.ReactElement {
  return (
    <label className="settings__row">
      <span className="settings__label">
        {t('Task completion alerts')}
        <span className="settings__hint">
          {t(
            'Alerts you when work finishes in a tab you are not watching. It only judges by whether output is flowing, so a long pause for thinking can look like completion.',
          )}
        </span>
      </span>
      <input
        type="checkbox"
        checked={notifyEnabled}
        onChange={(event) => onNotifyChange(event.target.checked)}
      />
    </label>
  )
}

export function CliSection({
  defaultCli,
  onDefaultCliChange,
}: {
  defaultCli: CliKind
  onDefaultCliChange: (cli: CliKind) => void
}): React.ReactElement {
  return (
    <div className="settings__row">
      <span className="settings__label">
        {t('Default CLI')}
        <span className="settings__hint">
          {t('The CLI preselected when you open a new folder. Projects already open are unaffected.')}
        </span>
      </span>
      <CliSelect value={defaultCli} onChange={onDefaultCliChange} label="" />
    </div>
  )
}

export function AdvancedSection({
  skipPermissions,
  onSkipPermissionsChange,
  mcpEnabled,
  onMcpEnabledChange,
}: {
  skipPermissions: boolean
  onSkipPermissionsChange: (enabled: boolean) => void
  mcpEnabled: boolean
  onMcpEnabledChange: (enabled: boolean) => void
}): React.ReactElement {
  return (
    <>
      <label className="settings__row">
        <span className="settings__label">
          {t('Skip permissions')}
          <span className="settings__hint">
            {t(
              'Starts Claude Code with --dangerously-skip-permissions. It asks before neither editing files nor running commands. Applies to terminals started from now on; sessions already running are unaffected.',
            )}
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
          {t('App control tools (MCP)')}
          <span className="settings__hint">
            {t(
              'Lets Claude Code open this app’s files on screen. When on, one server listens on 127.0.0.1 only; when off, that port closes. The tools attach to terminals started from now on.',
            )}
          </span>
        </span>
        <input
          type="checkbox"
          checked={mcpEnabled}
          onChange={(event) => onMcpEnabledChange(event.target.checked)}
        />
      </label>
    </>
  )
}
