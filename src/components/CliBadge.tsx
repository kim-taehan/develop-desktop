import { CLI_LABEL, CLI_SHORT, type CliKind } from '../../shared/cli'

// 어느 CLI 로 도는지 알려주는 작은 표. 탭과 최근 목록이 같은 것을 쓴다.
//
// CLI 마다 색이 다르다 — 탭이 여럿일 때 글자를 읽지 않고도 구분되어야 한다.
// 색은 CSS 가 정한다 (.cli-badge--claude 등).

export function CliBadge({ cli }: { cli: CliKind }): React.ReactElement {
  return (
    <span className={`cli-badge cli-badge--${cli}`} title={CLI_LABEL[cli]}>
      {CLI_SHORT[cli]}
    </span>
  )
}
