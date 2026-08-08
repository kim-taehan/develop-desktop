import { CLI_KINDS, CLI_LABEL, type CliKind } from '../../shared/cli'

// 어느 CLI 를 띄울지 고른다. 런처(열 때)와 사이드바(연 뒤 바꿀 때)가 같은 것을 쓴다.

export interface CliSelectProps {
  value: CliKind
  onChange: (cli: CliKind) => void
  /** 화면에 붙일 이름. 무엇을 고르는 칸인지 밝혀야 한다. */
  label: string
}

export function CliSelect({ value, onChange, label }: CliSelectProps): React.ReactElement {
  return (
    <label className="cli">
      {/* 설정 창처럼 이미 이름이 붙어 있는 자리에서는 label 을 비운다 */}
      {label !== '' && <span className="cli__label">{label}</span>}
      <select
        className="cli__select"
        value={value}
        onChange={(event) => onChange(event.target.value as CliKind)}
      >
        {CLI_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {CLI_LABEL[kind]}
          </option>
        ))}
      </select>
    </label>
  )
}
